import type { RequestTurn, Output } from "./transport";
export type Update =
  | Output
  | { type: "progress"; message: string }
  | { type: "error"; message: string };

export function askTutor(
  email: string,
  conversation: { id: string; cursor: number },
  turn: RequestTurn,
  receive: (frame: Output) => void,
  failed: (message: string) => void,
  progress: (message: string) => void,
) {
  const controller = new AbortController();
  const { signal } = controller;
  async function run() {
    for (let attempt = 0; attempt < 4 && !signal.aborted; attempt++) {
      try {
        const response = await fetch("/tutor/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, conversation, turn }),
          signal: AbortSignal.any([signal, AbortSignal.timeout(120000)]),
        });
        if (signal.aborted) return;
        if (response.status === 401)
          return failed("Session expired. Sign in again, then retry.");
        if ([404, 409, 410].includes(response.status))
          return failed(
            "This tutor session is gone. Retry to start a new conversation.",
          );
        if (turn.type === "voice" && !response.ok)
          return failed(
            response.status >= 500
              ? "Voice replies are unavailable. Retry the upload in a minute, or type your question."
              : "Recording upload rejected. Retry the upload, record again or type your question.",
          );
        if (!response.ok || !response.body)
          return failed("The tutor is unavailable. Try again in a minute.");
        const reader = response.body
          .pipeThrough(new TextDecoderStream())
          .getReader();
        let pending = "";
        try {
          while (!signal.aborted) {
            const { done, value } = await reader.read();
            if (signal.aborted) return;
            if (done) break;
            const lines = (pending + value).split("\n");
            pending = lines.pop()!;
            for (const line of lines) {
              const frame: Update = JSON.parse(line);
              if (frame.type === "error") return failed(frame.message);
              if (frame.type === "progress") {
                progress(frame.message);
                continue;
              }
              if (frame.event_id <= conversation.cursor) continue;
              if (
                frame.client_message_id !== turn.client_message_id ||
                frame.event_id !== conversation.cursor + 1
              )
                return failed(
                  "The tutor reply could not be read. Retry your question.",
                );
              conversation.cursor = frame.event_id;
              receive(frame);
              if (frame.type === "failed" || frame.type === "done") return;
            }
          }
        } finally {
          void reader.cancel().catch(() => {});
        }
      } catch {
        if (signal.aborted) return;
      }
      if (attempt < 3) {
        progress("Reconnecting to resume your answer…");
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
      }
    }
    if (!signal.aborted)
      failed("The connection to the tutor closed. Try again.");
  }
  void run();
  return () => controller.abort();
}
