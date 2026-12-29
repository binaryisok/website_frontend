import { sets } from "./questions";
export const examples = Object.values(sets).flatMap((set) => set.questions);
const words = (s: string) =>
  s
    .toLowerCase()
    .match(/[a-z₀-₉0-9]{3,}/g)
    ?.filter(
      (w) =>
        ![
          "the",
          "what",
          "how",
          "does",
          "and",
          "for",
          "why",
          "can",
          "you",
          "find",
        ].includes(w),
    ) ?? [];
export function explain(input: string, previous?: number) {
  const query = words(input);
  const scores = examples.map(
    (q) => query.filter((w) => words(q.prompt).includes(w)).length,
  );
  const best = Math.max(...scores);
  const index = best
    ? scores.indexOf(best)
    : /^(why|explain|show|hint|repeat)\b/i.test(input)
      ? previous
      : undefined;
  if (index === undefined)
    return {
      text: "I can explain the six practice questions. Choose one below or ask about momentum, pH or roots.",
    };
  const q = examples[index];
  const text = /\bhint\b/i.test(input)
    ? [
        "What is the vertical velocity at the highest point?",
        "Express kinetic energy in terms of momentum and mass.",
        "Count gas molecules on each side.",
        "HCl is a strong acid. Start with the hydrogen ion concentration.",
        "Expand the square of the sum of the roots.",
        "Find where the first derivative vanishes.",
      ][index]
    : q.solution + " Answer: " + q.choices[q.key] + ".";
  return {
    index,
    text:
      (input === q.prompt ? "" : "For this example: " + q.prompt + "\n\n") +
      text,
  };
}
