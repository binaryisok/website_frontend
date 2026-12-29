import type { TutorPrompt } from "./prompts";
export type Question = {
  prompt: string;
  choices: string[];
  key: number;
  solution: string;
};
export const sets: Record<
  string,
  { name: string; topic: string; questions: Question[] }
> = {
  physics: {
    name: "Physics",
    topic: "Motion & energy",
    questions: [
      {
        prompt:
          "A ball is thrown vertically upward at 20 m/s. Ignoring air resistance, how high does it rise? Take g = 10 m/s².",
        choices: ["10 m", "20 m", "40 m", "80 m"],
        key: 1,
        solution:
          "At the top v = 0. From v² = u² − 2gh, the rise is 400 / 20 = 20 m.",
      },
      {
        prompt:
          "A particle doubles its momentum at constant mass. By what factor does its kinetic energy change in classical mechanics?",
        choices: ["2", "3", "4", "8"],
        key: 2,
        solution: "K = p² / (2m). Doubling p multiplies K by 2² = 4.",
      },
    ],
  },
  chemistry: {
    name: "Chemistry",
    topic: "Equilibrium & acids",
    questions: [
      {
        prompt:
          "For N₂(g) + 3H₂(g) ⇌ 2NH₃(g), which direction does equilibrium shift when volume decreases at fixed temperature?",
        choices: [
          "Towards NH₃",
          "Towards N₂",
          "No shift",
          "Depends on catalyst",
        ],
        key: 0,
        solution:
          "Compression favours fewer gas molecules. Four moles of gaseous reactants form two moles of product.",
      },
      {
        prompt: "What is the approximate pH of 0.001 M HCl in water at 25 °C?",
        choices: ["1", "2", "3", "11"],
        key: 2,
        solution:
          "HCl dissociates fully. With [H⁺] ≈ 10⁻³ M, pH = −log₁₀(10⁻³) = 3.",
      },
    ],
  },
  mathematics: {
    name: "Mathematics",
    topic: "Roots & derivatives",
    questions: [
      {
        prompt: "If a and b are the roots of x² − 5x + 3 = 0, find a² + b².",
        choices: ["13", "19", "22", "25"],
        key: 1,
        solution:
          "The sum is 5 and product is 3. So (a + b)² − 2ab = 25 − 6 = 19.",
      },
      {
        prompt: "At which x does f(x) = x³ − 3x have a local minimum?",
        choices: ["−1", "0", "1", "3"],
        key: 2,
        solution:
          "f′(x) = 3x² − 3 vanishes at ±1. The second derivative 6x is positive at x = 1.",
      },
    ],
  },
};
export function subjectFor(id: string) {
  return Object.hasOwn(sets, id) ? sets[id] : undefined;
}
/** The practice prompts the tutor offers, rendered on the server. */
export function tutorPrompts(): TutorPrompt[] {
  return Object.entries(sets).flatMap(([subject, { name, questions }]) =>
    questions.map(({ prompt }) => ({ subject, name, prompt })),
  );
}
