import { useEffect, useRef, useState } from "react";
import { Answer } from "./Answer";
import { TurnError, TutorEmpty } from "./TutorStates";
import { useReducedMotion } from "./useReducedMotion";
import { revealedSentences } from "../lib/motion";
import {
  SLOW_AFTER_MS,
  statusPrefix,
  type Phase,
  type Turn,
} from "../lib/socket/state";

// True once `key` has stayed the same for `after` milliseconds.
export function useSlowResponse(key: string | null, after = SLOW_AFTER_MS) {
  const [slowKey, setSlowKey] = useState<string | null>(null);
  useEffect(() => {
    if (key === null) return;
    const timer = setTimeout(() => setSlowKey(key), after);
    return () => clearTimeout(timer);
  }, [key, after]);
  return key !== null && slowKey === key;
}

export const SLOW_MESSAGE =
  "The tutor is taking longer than usual. Keep waiting or stop and retry.";

export function TutorLog({
  turns,
  phase,
  retrySlow,
}: {
  turns: Turn[];
  phase: Phase;
  retrySlow: () => void;
}) {
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, phase]);
  const last = turns.at(-1);
  const reduced = useReducedMotion();
  return (
    <>
      {phase === "empty" && <TutorEmpty />}
      <div
        ref={log}
        role="log"
        aria-label="Conversation"
        // Keyboard users can scroll a long conversation once it has turns.
        tabIndex={turns.length ? 0 : undefined}
        className="my-4 flex-auto max-h-[55dvh] overflow-auto space-y-4 empty:my-0 empty:flex-none"
      >
        {turns.map((turn) => (
          <article key={turn.id} className="enter">
            <div className="panel question" data-sending={turn.sending}>
              {turn.question}
            </div>
            <div
              className="panel answer whitespace-pre-wrap"
              aria-busy={turn.status === "writing"}
              data-state={turn === last ? phase : turn.status}
            >
              {turn.status === "complete" ? (
                <Answer text={turn.answer} />
              ) : reduced && turn.status === "writing" ? (
                // Reduced motion reveals a streaming answer per sentence.
                revealedSentences(turn.answer)
              ) : (
                turn.answer
              )}
              {turn === last && phase === "loading" && (
                // The status region announces progress; this is visual only.
                <span aria-hidden="true" className="text-text-2">
                  Tutor is thinking…
                </span>
              )}
              {turn.status === "stopped" && (
                <small>{statusPrefix(turn)}Stopped</small>
              )}
              {turn.status === "failed" && (
                <>
                  <small>{statusPrefix(turn)}Not finished</small>
                  <TurnError message={turn.error ?? ""} />
                </>
              )}
              {turn === last && phase === "slow" && (
                <span className="block mt-2 text-body-sm text-warning">
                  <span aria-hidden="true">{SLOW_MESSAGE} </span>
                  <button type="button" onClick={retrySlow}>
                    Stop and retry
                  </button>
                </span>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
