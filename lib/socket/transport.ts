// The backend owns framing and resume semantics. Never replay requests here.
export function connect(
  url: string,
  onFrame: (event: MessageEvent) => void,
  onStatus: (status: "online" | "retrying" | "closed") => void,
  open = (url: string) => new WebSocket(url),
  delay = 500,
) {
  let stopped = false,
    retries = 0,
    socket: WebSocket,
    timer: ReturnType<typeof setTimeout>;
  function start() {
    const active = (socket = open(url));
    active.onopen = () => {
      if (!stopped) onStatus("online");
    };
    active.onmessage = (event) => {
      if (!stopped && socket === active) {
        retries = 0;
        onFrame(event);
      }
    };
    active.onclose = (event) => {
      if (stopped || socket !== active) return;
      if (
        event.code === 1000 ||
        event.code === 1008 ||
        event.code >= 4000 ||
        retries >= 4
      ) {
        onStatus("closed");
        return;
      }
      onStatus("retrying");
      timer = setTimeout(start, delay * 2 ** retries++);
    };
  }
  start();
  return {
    send(data: string | ArrayBuffer) {
      if (stopped || socket.readyState !== 1) return false;
      socket.send(data);
      return true;
    },
    close() {
      stopped = true;
      clearTimeout(timer);
      socket.close();
    },
  };
}

// Browser-only practice source until the service publishes its tutor protocol.
export function streamText(
  text: string,
  emit: (index: number, chunk: string) => void,
  done: () => void,
) {
  const chunks = text.match(/\S+\s*/g) ?? [];
  let index = 0;
  const timer = setInterval(() => {
    if (index < chunks.length) {
      emit(index, chunks[index]);
      index++;
    } else {
      clearInterval(timer);
      done();
    }
  }, 75);
  return () => clearInterval(timer);
}

export function streamModel(
  question: string,
  history: LanguageModelMessage[],
  emit: (index: number, text: string) => void,
  done: () => void,
  failed: () => void,
) {
  const controller = new AbortController();
  const { signal } = controller;
  async function run() {
    const model = await LanguageModel.create({
      signal,
      initialPrompts: [
        {
          role: "system",
          content:
            "Tutor a JEE student in physics, chemistry and mathematics. Explain each step briefly in plain text. Give only a hint when requested.",
        },
        ...history,
      ],
    });
    try {
      const reader = model.promptStreaming(question, { signal }).getReader();
      let index = 0;
      while (!signal.aborted) {
        const { done: finished, value } = await reader.read();
        if (signal.aborted) return;
        if (finished) {
          if (index) done();
          else failed();
          return;
        }
        emit(index++, value);
      }
    } finally {
      model.destroy();
    }
  }
  run().catch(() => {
    if (!signal.aborted) failed();
  });
  return () => controller.abort();
}
