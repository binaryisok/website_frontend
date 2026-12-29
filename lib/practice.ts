import type { Question } from "./questions";
export function score(items: Question[], answers: number[]) {
  if (
    items.length !== answers.length ||
    items.some(
      (q, i) =>
        !Number.isInteger(answers[i]) ||
        answers[i] < 0 ||
        answers[i] >= q.choices.length,
    )
  )
    throw new RangeError("Invalid attempt");
  return items.filter((q, i) => q.key === answers[i]).length;
}
