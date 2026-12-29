import { sets } from "./questions";
import { misses } from "./history";

export type Deck = {
  id: string;
  title: string;
  total: number;
  due: number;
  solved: number;
  fresh: number;
};
export type Summary = {
  due: number;
  minutes: number;
  fresh: number;
  correct: number;
  answered: number;
  accuracy?: number;
  next?: string;
};

// A JEE multiple-choice question takes about a minute to re-attempt.
export const minutesPerQuestion = 1;

// Decks are the bundled question sets. Missed questions in the latest stored
// result are due; sets never attempted count as new. The backend has no
// flashcard or spaced-repetition endpoints yet.
export function decks(results: Record<string, number[]>): Deck[] {
  return Object.entries(sets).map(([id, set]) => {
    const total = set.questions.length;
    const answers = results[id];
    const due = answers ? misses(id, answers).length : 0;
    return {
      id,
      title: set.topic,
      total,
      due,
      solved: answers ? total - due : 0,
      fresh: answers ? 0 : total,
    };
  });
}

// The next deck to review is the one with the largest share of misses.
export function summary(list: Deck[]): Summary {
  const due = list.reduce((sum, d) => sum + d.due, 0);
  const correct = list.reduce((sum, d) => sum + d.solved, 0);
  const answered = list.reduce((sum, d) => sum + (d.fresh ? 0 : d.total), 0);
  const next = list
    .filter((d) => d.due > 0)
    .sort((a, b) => b.due / b.total - a.due / a.total)[0]?.id;
  return {
    due,
    minutes: Math.ceil(due * minutesPerQuestion),
    fresh: list.reduce((sum, d) => sum + d.fresh, 0),
    correct,
    answered,
    accuracy: answered ? Math.round((correct / answered) * 100) : undefined,
    next,
  };
}

export const plural = (n: number, word: string) =>
  n + " " + word + (n === 1 ? "" : "s");

export function deckStatus(deck: Deck) {
  if (deck.fresh) return plural(deck.fresh, "new question");
  if (!deck.due) return deck.solved + " solved · all correct";
  return deck.due + " due · " + deck.solved + " solved";
}
