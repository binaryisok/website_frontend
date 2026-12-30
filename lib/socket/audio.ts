export function speechBuffer(speak: (sentence: string) => void) {
  let pending = "";
  return (chunk: string, finish = false) => {
    pending += chunk;
    if (finish || /[.!?]\s$/.test(pending) || pending.length >= 200) {
      if (pending.trim()) speak(pending.trim());
      pending = "";
    }
  };
}
export function dictate(
  recognition: SpeechRecognition,
  append: (text: string) => void,
  finish: (error?: string) => void,
) {
  let ended = false;
  function end(error?: string) {
    if (!ended) {
      ended = true;
      finish(error);
    }
  }
  recognition.lang = "en-IN";
  recognition.onresult = (e) => {
    if (!ended) append(e.results[0][0].transcript);
  };
  recognition.onerror = (e) =>
    end(
      e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "Microphone access denied. Allow access or type your question."
        : "Voice input stopped. Type your question instead.",
    );
  recognition.onend = () => end();
  try {
    recognition.start();
  } catch {
    end("Microphone unavailable. Type your question.");
  }
  return () => {
    end();
    recognition.abort();
  };
}

export function encode(samples: Float32Array) {
  const pcm = new DataView(new ArrayBuffer(samples.length * 2));
  samples.forEach((v, i) =>
    pcm.setInt16(
      i * 2,
      Math.max(-32768, Math.min(32767, Math.round(v * 32768))),
      true,
    ),
  );
  let data = "";
  const bytes = new Uint8Array(pcm.buffer);
  for (let i = 0; i < bytes.length; i += 8192)
    data += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(data);
}
export function decode(data: string) {
  const bytes = atob(data);
  if (bytes.length % 2) throw Error("Incomplete PCM");
  const samples = new Float32Array(bytes.length / 2);
  for (let i = 0; i < samples.length; i++) {
    const value = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8);
    samples[i] = (value >= 32768 ? value - 65536 : value) / 32768;
  }
  return samples;
}
export function playback(idle: () => void = () => {}) {
  const context = new AudioContext();
  let next = 0;
  let pending = 0;
  let stopped = false;
  return {
    push(data: string) {
      const samples = decode(data);
      if (!samples.length) throw Error("Empty PCM");
      const buffer = context.createBuffer(1, samples.length, 24000);
      buffer.getChannelData(0).set(samples);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      next = Math.max(next, context.currentTime + 0.01);
      source.start(next);
      pending++;
      source.onended = () => {
        if (--pending === 0 && !stopped) idle();
      };
      next += buffer.duration;
    },
    pause: () => context.suspend(),
    resume: () => context.resume(),
    stop() {
      stopped = true;
      void context.close();
    },
  };
}
export const recordingSeconds = 60;
export async function record(
  limit: () => void,
  interrupted: () => void,
  tick: (seconds: number) => void,
) {
  const context = new AudioContext({ sampleRate: 16000 });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1 },
    });
    try {
      const input = context.createMediaStreamSource(stream);
      const processor = context.createScriptProcessor(4096, 1, 1);
      const samples = new Float32Array(16000 * recordingSeconds);
      let offset = 0;
      input.connect(processor);
      processor.connect(context.destination);
      const tracks = stream.getTracks();
      for (const track of tracks) track.onended = interrupted;
      const started = performance.now();
      const clock = setInterval(
        () =>
          tick(
            Math.min(
              recordingSeconds,
              Math.floor((performance.now() - started) / 1000),
            ),
          ),
        1000,
      );
      const timer = setTimeout(limit, recordingSeconds * 1000);
      processor.onaudioprocess = (e) => {
        const chunk = e.inputBuffer
          .getChannelData(0)
          .subarray(0, samples.length - offset);
        samples.set(chunk, offset);
        offset += chunk.length;
        if (offset === samples.length) limit();
      };

      return (send: boolean) => {
        clearTimeout(timer);
        clearInterval(clock);
        for (const track of tracks) track.onended = null;
        processor.onaudioprocess = null;
        processor.disconnect();
        input.disconnect();
        stream.getTracks().forEach((track) => track.stop());
        void context.close();
        return send && offset ? encode(samples.subarray(0, offset)) : "";
      };
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop());
      throw error;
    }
  } catch (error) {
    void context.close();
    throw error;
  }
}
