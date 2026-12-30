export type Turn = {
  id: number;
  question: string;
  answer: string;
  next: number;
  status: "writing" | "complete" | "stopped" | "failed";
  error?: string;
  // Shown optimistically: sent, but the tutor has not yet answered with an
  // event for it. Only a turn still sending can be rolled back.
  sending?: true;
};
type Action =
  | { type: "start"; id: number; question: string }
  | { type: "transcript"; id: number; text: string }
  | { type: "chunk"; id: number; index: number; text: string }
  | { type: "complete" | "stopped" | "accepted"; id: number }
  // With `rollback`, a turn the tutor has not accepted is removed instead.
  | { type: "failed"; id: number; message: string; rollback?: boolean }
  | { type: "restore"; turns: Turn[] };
export function chat(turns: Turn[], action: Action): Turn[] {
  const last = turns.at(-1);
  // A remembered conversation only fills an empty tutor.
  if (action.type === "restore")
    return turns.length ? turns : action.turns.slice(-50);
  if (action.type === "start") {
    if (last && (last.status === "writing" || last.id >= action.id))
      return turns;
    // The oldest turn leaves the log of 50 only once the new one settles,
    // so a rollback brings the log back whole.
    return [
      ...turns,
      {
        id: action.id,
        question: action.question,
        answer: "",
        next: 0,
        status: "writing",
        sending: true,
      },
    ];
  }
  if (!last || last.id !== action.id || last.status !== "writing") return turns;
  // The tutor never took the question, so the log returns to how it was.
  if (action.type === "failed" && action.rollback && last.sending)
    return turns.slice(0, -1);
  if (action.type === "accepted")
    return last.sending ? settle(turns, last) : turns;
  if (action.type === "transcript")
    return [
      ...turns.slice(0, -1),
      {
        ...last,
        question:
          (last.question === "Voice question" ? "" : last.question) +
          action.text,
      },
    ];
  if (action.type === "chunk") {
    if (action.index !== last.next) return turns;
    return [
      ...turns.slice(0, -1),
      { ...last, next: last.next + 1, answer: last.answer + action.text },
    ];
  }
  if (action.type === "failed")
    return settle(turns, { ...last, status: "failed", error: action.message });
  return settle(turns, { ...last, status: action.type });
}
// Replaces the last turn with `turn`, no longer sending, and keeps 50 turns.
function settle(turns: Turn[], turn: Turn) {
  const copy = { ...turn };
  delete copy.sending;
  return [...turns.slice(0, -1), copy].slice(-50);
}

// A turn with no new content for this long is shown as a slow response.
export const SLOW_AFTER_MS = 15000;
export type Phase =
  "empty" | "loading" | "streaming" | "slow" | "complete" | "stopped" | "error";
export function phase(last: Turn | undefined, stalled: boolean): Phase {
  if (!last) return "empty";
  if (last.status === "writing")
    return stalled ? "slow" : last.answer ? "streaming" : "loading";
  return last.status === "failed" ? "error" : last.status;
}
// Changes whenever the active turn shows new content, restarting the slow timer.
export function activity(last: Turn | undefined) {
  return last?.status === "writing"
    ? `${last.id}:${last.next}:${last.question}`
    : null;
}
// Separates a finished turn's status from its answer text. With no text the
// status leads the bubble on its own.
export function statusPrefix(turn: Pick<Turn, "answer">) {
  return turn.answer ? " · " : "";
}
