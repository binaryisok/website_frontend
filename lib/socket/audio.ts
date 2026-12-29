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
        : "Voice input failed. Try typing instead.",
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
