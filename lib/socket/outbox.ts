// Typed tutor questions sent while the browser is offline. They wait here, in
// the order they were sent, and go out one at a time once it is back online.
// Like the conversation in ./memory, the queue lives in page memory only and
// is never written to browser storage.

export type Queued = { id: string; text: string };
export const QUEUE_LIMIT = 5;
export const QUESTION_LIMIT = 1000;

export type Enqueued =
  | { added: true; queue: Queued[] }
  | { added: false; queue: Queued[]; reason: "empty" | "duplicate" | "full" };

export function enqueue(queue: Queued[], text: string, id: string): Enqueued {
  const question = text.trim().slice(0, QUESTION_LIMIT);
  if (!question) return { added: false, queue, reason: "empty" };
  if (queue.some((item) => item.text === question))
    return { added: false, queue, reason: "duplicate" };
  if (queue.length >= QUEUE_LIMIT)
    return { added: false, queue, reason: "full" };
  return { added: true, queue: [...queue, { id, text: question }] };
}

export function remove(queue: Queued[], id: string) {
  const left = queue.filter((item) => item.id !== id);
  return left.length === queue.length ? queue : left;
}

// What the status line says after a question is offered to the queue.
export function queuedNotice(result: Enqueued) {
  if (result.added) {
    const count = result.queue.length;
    return count === 1
      ? "You are offline. Your question is queued and will be sent when you reconnect."
      : `You are offline. ${count} questions are queued and will be sent in order when you reconnect.`;
  }
  if (result.reason === "duplicate")
    return "That question is already queued. It will be sent when you reconnect.";
  if (result.reason === "full")
    return `You are offline and ${QUEUE_LIMIT} questions are already queued. Remove one or wait until you reconnect.`;
  return "";
}

// The next queued question to send, once the browser is online and the tutor
// is free for a new question.
export function nextToSend(queue: Queued[], online: boolean, idle: boolean) {
  return online && idle ? queue[0] : undefined;
}

// Online state for useSyncExternalStore. Browsers report `navigator.onLine`
// and fire `online` and `offline` on the window when it changes.
type Network = Pick<Window, "addEventListener" | "removeEventListener"> & {
  navigator: Pick<Navigator, "onLine">;
};
export function watchOnline(network: Network, changed: () => void) {
  network.addEventListener("online", changed);
  network.addEventListener("offline", changed);
  return () => {
    network.removeEventListener("online", changed);
    network.removeEventListener("offline", changed);
  };
}
// Without a navigator, as on the server, the tutor is assumed online.
export function isOnline(network?: { navigator?: Pick<Navigator, "onLine"> }) {
  return network?.navigator?.onLine ?? true;
}

let kept: { email: string; queue: Queued[] } | null = null;
export function keepQueue(email: string, queue: Queued[]) {
  kept = queue.length ? { email, queue } : null;
}
export function recallQueue(email: string): Queued[] {
  return kept?.email === email ? kept.queue : [];
}
export function forgetQueue() {
  kept = null;
}
