import { sets } from "./questions";
import { misses } from "./history";
import { cardId, isDue, type Schedule } from "./flashcards";

export type Deck = {
  id: string;
  title: string;
  total: number;
  due: number;
  later: number;
  solved: number;
  fresh: number;
};
export type Summary = {
  due: number;
  later: number;
  minutes: number;
  fresh: number;
  correct: number;
  answered: number;
  accuracy?: number;
};

// A JEE multiple-choice question takes about a minute to re-attempt.
export const minutesPerQuestion = 1;

// Decks are the bundled question sets. Missed questions in the latest stored
// result are flashcards: due until graded, then again once the flashcard
// schedule says so (`later` until then). Sets never attempted count as new.
// The backend has no flashcard or spaced-repetition endpoints yet.
export function decks(
  results: Record<string, number[]>,
  schedule: Schedule = {},
  now = 0,
): Deck[] {
  return Object.entries(sets).map(([id, set]) => {
    const total = set.questions.length;
    const answers = results[id];
    const missed = answers ? misses(id, answers) : [];
    const due = missed.filter((i) =>
      isDue(schedule, cardId(id, i), now),
    ).length;
    return {
      id,
      title: set.topic,
      total,
      due,
      later: missed.length - due,
      solved: answers ? total - missed.length : 0,
      fresh: answers ? 0 : total,
    };
  });
}

export function summary(list: Deck[]): Summary {
  const sum = (pick: (d: Deck) => number) =>
    list.reduce((total, d) => total + pick(d), 0);
  const due = sum((d) => d.due);
  const correct = sum((d) => d.solved);
  const answered = sum((d) => (d.fresh ? 0 : d.total));
  return {
    due,
    later: sum((d) => d.later),
    minutes: Math.ceil(due * minutesPerQuestion),
    fresh: sum((d) => d.fresh),
    correct,
    answered,
    accuracy: answered ? Math.round((correct / answered) * 100) : undefined,
  };
}

export const plural = (n: number, word: string) =>
  n + " " + word + (n === 1 ? "" : "s");

export function deckStatus(deck: Deck) {
  if (deck.fresh) return plural(deck.fresh, "new question");
  if (deck.due) return deck.due + " due · " + deck.solved + " solved";
  if (deck.later) return deck.solved + " solved · " + deck.later + " scheduled";
  return deck.solved + " solved · all correct";
}
