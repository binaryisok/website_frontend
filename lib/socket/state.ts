export type Turn = {
  id: number;
  question: string;
  answer: string;
  next: number;
  status: "writing" | "complete" | "stopped" | "failed";
  error?: string;
};
type Action =
  | { type: "start"; id: number; question: string }
  | { type: "transcript"; id: number; text: string }
  | { type: "chunk"; id: number; index: number; text: string }
  | { type: "complete" | "stopped"; id: number }
  | { type: "failed"; id: number; message: string }
  | { type: "restore"; turns: Turn[] };
export function chat(turns: Turn[], action: Action): Turn[] {
  const last = turns.at(-1);
  // A remembered conversation only fills an empty tutor.
  if (action.type === "restore")
    return turns.length ? turns : action.turns.slice(-50);
  if (action.type === "start") {
    if (last && (last.status === "writing" || last.id >= action.id))
      return turns;
    return [
      ...turns.slice(-49),
      {
        id: action.id,
        question: action.question,
        answer: "",
        next: 0,
        status: "writing",
      },
    ];
  }
  if (!last || last.id !== action.id || last.status !== "writing") return turns;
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
    return [
      ...turns.slice(0, -1),
      { ...last, status: "failed", error: action.message },
    ];
  return [...turns.slice(0, -1), { ...last, status: action.type }];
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
