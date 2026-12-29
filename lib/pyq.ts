import type { Question } from "./questions";
export const quiz: Question = {
  prompt:
    "On a true-false quiz, a student always answers correctly when they know the answer and otherwise guesses with a 50% chance of success. One sixth of correct responses are guesses. What is the probability that the student knows a randomly chosen answer?",
  choices: ["1/12", "1/7", "5/7", "5/12"],
  key: 2,
  solution:
    "For every guessed correct answer there is one guessed wrong answer and five known answers. That gives 5 known answers out of 7.",
};
export const paper = "JEE Advanced 2024 · Paper 1 · Maths Q2";
