import "server-only";
import validate from "../api/server-validator.cjs";
import type { components } from "../api/frames";

// Reopen the socket only. The protocol layer handles authentication and replay.
export function connect(
  url: string,
  onFrame: (event: MessageEvent) => void,
  onStatus: (status: "online" | "retrying" | "closed" | "expired") => void,
  open = (url: string) => new WebSocket(url),
  delay = 500,
) {
  let stopped = false,
    retries = 0,
    socket: WebSocket,
    timer: ReturnType<typeof setTimeout>;
  function start() {
    let active: WebSocket;
    try {
      active = socket = open(url);
    } catch {
      queueMicrotask(() => {
        if (!stopped) onStatus("closed");
      });
      return;
    }
    active.onopen = () => {
      if (!stopped) onStatus("online");
    };
    active.onmessage = (event) => {
      if (!stopped && socket === active) {
        onFrame(event);
      }
    };
    active.onclose = (event) => {
      if (stopped || socket !== active) return;
      if (event.code === 4401 || event.code === 4404) {
        onStatus("expired");
        return;
      }
      if (event.code === 1008 || event.code >= 4000 || retries >= 4) {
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
      socket?.close();
    },
  };
}

type Client = components["schemas"]["Client"];
type Server = components["schemas"]["Server"];
export type RequestTurn = Exclude<Client, { type: "auth" }>;
export type Output = Extract<Server, { event_id: number }>;
function valid(value: unknown): value is Server {
  return validate(value);
}

export function streamTurn(
  url: string,
  token: string,
  conversation: { id: string; cursor: number },
  turn: RequestTurn,
  receive: (frame: Output) => void,
  failed: (message: string) => void,
  open?: (url: string) => WebSocket,
  progress: (message: string) => void = () => {},
) {
  let ready = false,
    ended = false,
    attempts = 0;
  let timeout: ReturnType<typeof setTimeout>,
    retry: ReturnType<typeof setTimeout>;
  function close() {
    ended = true;
    clearTimeout(timeout);
    clearTimeout(retry);
    socket?.close();
  }
  function fail(message: string) {
    if (ended) return;
    close();
    failed(message);
  }
  function arm() {
    clearTimeout(timeout);
    timeout = setTimeout(
      () => fail("Tutor timed out. Please try again."),
      60000,
    );
  }
  function send(frame: Client) {
    socket.send(JSON.stringify(frame));
  }
  function submit() {
    if (ready && !ended) {
      progress(
        turn.type === "voice"
          ? "Transcribing recording…"
          : "Waiting for the tutor…",
      );
      send(turn);
    }
  }
  function handle({ data }: MessageEvent) {
    try {
      const frame: unknown = JSON.parse(data);
      if (!valid(frame)) throw Error();
      if (frame.type === "drain") {
        ready = false;
        return;
      }
      if (frame.type === "error") {
        if (frame.code === "BUSY" && attempts++ < 24) {
          progress("Tutor busy. Retrying…");
          clearTimeout(retry);
          retry = setTimeout(submit, 2000);
          return;
        }
        return fail(
          {
            QUOTA: "Daily tutor limit reached.",
            UNAUTHORIZED: "Tutor session expired. Retry or sign in again.",
            BAD_REQUEST:
              turn.type === "voice"
                ? "Recording upload rejected. Record again or type your question."
                : "Check your question and try again.",
            BUSY: "Tutor is busy. Try again shortly.",
            CONFLICT:
              "This tutor session is gone. Retry to start a new conversation.",
            INTERNAL_ERROR:
              turn.type === "voice"
                ? "Voice provider unavailable. Try again later."
                : "Tutor unavailable. Try again later.",
          }[frame.code],
        );
      }
      if (frame.type === "ready") {
        if (frame.conversation_id !== conversation.id || ready) throw Error();
        ready = true;
        submit();
        return;
      }
      if (frame.event_id <= conversation.cursor) return;
      if (
        frame.event_id !== conversation.cursor + 1 ||
        frame.client_message_id !== turn.client_message_id
      )
        throw Error();
      progress("");
      conversation.cursor = frame.event_id;
      arm();
      if (frame.type === "done" || frame.type === "failed") close();
      receive(frame);
    } catch {
      fail("Invalid tutor reply. Please retry.");
    }
  }
  const socket = connect(
    url,
    handle,
    (status) => {
      ready = false;
      clearTimeout(retry);
      if (status === "retrying")
        progress("Reconnecting to resume your answer…");
      if (status === "expired")
        fail("Tutor session expired. Retry or sign in again.");
      if (status === "closed") fail("Connection closed. Try again.");
      if (status === "online")
        send({
          type: "auth",
          access_token: token,
          conversation_id: conversation.id,
          ...(conversation.cursor
            ? { last_event_id: conversation.cursor }
            : {}),
        });
    },
    open,
  );
  arm();
  return close;
}
