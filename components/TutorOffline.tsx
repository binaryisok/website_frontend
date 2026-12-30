import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  enqueue,
  isOnline,
  keepQueue,
  nextToSend,
  queuedNotice,
  recallQueue,
  remove,
  watchOnline,
  type Queued,
} from "../lib/socket/outbox";

export const OFFLINE_TITLE = "You are offline";
export const OFFLINE_HELP =
  "Typed questions you send now wait here and go out in order when you reconnect. Voice recordings need a connection.";
export const SENDING_TITLE = "Sending queued questions";
export const SENDING_HELP =
  "You are back online. Each queued question goes out once the tutor is free. If a question fails, retry it or send a new one to continue.";

// The offline notice and the questions waiting to be sent, as a message card
// of the Stitch screen 02-tutor-chat. Changes are announced through the
// tutor's status line, so this card is not a live region.
export function TutorOffline({
  online,
  queue,
  drop,
}: {
  online: boolean;
  queue: Queued[];
  drop: (id: string) => void;
}) {
  if (online && !queue.length) return null;
  return (
    <section
      data-state={online ? "sending-queue" : "offline"}
      aria-labelledby="tutor-offline-title"
      className="panel my-4 space-y-2"
    >
      <h2 id="tutor-offline-title" className="m-0 text-title-sm text-text">
        {online ? SENDING_TITLE : OFFLINE_TITLE}
      </h2>
      <p className="m-0 text-body-sm text-text-2">
        {online ? SENDING_HELP : OFFLINE_HELP}
      </p>
      {queue.length > 0 && (
        <ol aria-label="Queued questions" className="m-0 space-y-2 p-0">
          {queue.map((item) => (
            <li
              key={item.id}
              data-queued
              className="flex list-none items-center gap-2"
            >
              <span className="min-w-0 flex-1 break-words text-body-sm text-text">
                {item.text}
              </span>
              <button
                type="button"
                aria-label={"Remove queued question: " + item.text}
                onClick={() => {
                  // The button leaves with its question, so focus moves on.
                  document
                    .querySelector<HTMLElement>('[data-focus="question"]')
                    ?.focus();
                  drop(item.id);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// Browser online state; assumed online during server render.
export function useOnline() {
  return useSyncExternalStore(
    (changed) => watchOnline(window, changed),
    () => isOnline(window),
    () => true,
  );
}

// Typed questions asked while offline wait in a queue. Once the browser is
// back online they are sent in order, each when the tutor is `idle`, that is
// free for a new question with no failed question waiting for a retry.
export function useOfflineQueue({
  email,
  idle,
  ask,
  setDraft,
  setNotice,
}: {
  email: string | null | undefined;
  idle: boolean;
  ask: (question: string) => void;
  setDraft: (update: (current: string) => string) => void;
  setNotice: (notice: string) => void;
}) {
  const online = useOnline();
  const [queue, setQueue] = useState<Queued[]>([]);
  const latestAsk = useRef(ask);
  useEffect(() => {
    latestAsk.current = ask;
  });
  useEffect(() => {
    setQueue(email ? recallQueue(email) : []);
  }, [email]);
  useEffect(() => {
    if (email) keepQueue(email, queue);
  }, [email, queue]);
  useEffect(() => {
    const next = nextToSend(queue, online, idle && !!email);
    if (!next) return;
    setQueue((current) => remove(current, next.id));
    latestAsk.current(next.text);
  }, [queue, online, idle, email]);
  return {
    online,
    queue,
    // Sends the question, or queues it while the browser is offline.
    ask(question: string) {
      if (online) return ask(question);
      const result = enqueue(queue, question, crypto.randomUUID());
      if (result.added) {
        setQueue(result.queue);
        setDraft((current) => (current.trim() === question ? "" : current));
      }
      setNotice(queuedNotice(result));
    },
    drop: (id: string) => setQueue((current) => remove(current, id)),
  };
}
