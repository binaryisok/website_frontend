export type Turn = {
  id: number;
  question: string;
  answer: string;
  next: number;
  status: "writing" | "complete" | "stopped";
};
type Action =
  | { type: "start"; id: number; question: string }
  | { type: "transcript"; id: number; text: string }
  | { type: "chunk"; id: number; index: number; text: string }
  | { type: "complete" | "stopped"; id: number };
export function chat(turns: Turn[], action: Action): Turn[] {
  const last = turns.at(-1);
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
  return [...turns.slice(0, -1), { ...last, status: action.type }];
}
