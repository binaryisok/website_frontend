import { sets } from "./questions";
import { misses } from "./history";

// Flashcard review (Stitch J7-02) over the questions missed in the latest
// stored practice result. The backend has no flashcard or spaced-repetition
// endpoint, so the schedule lives in this browser next to the results.

export type Grade = "again" | "hard" | "good" | "easy";
export const grades: { grade: Grade; label: string; key: string }[] = [
  { grade: "again", label: "Again", key: "1" },
  { grade: "hard", label: "Hard", key: "2" },
  { grade: "good", label: "Good", key: "3" },
  { grade: "easy", label: "Easy", key: "4" },
];

export type Card = {
  id: string;
  deck: string;
  subject: string;
  topic: string;
  prompt: string;
  answer: string;
  solution: string;
};
// When a card is next due and the interval that led there, both in ms.
export type Entry = { due: number; interval: number };
export type Schedule = Record<string, Entry>;

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const cardId = (deck: string, index: number) => deck + "." + index;

export function cards(results: Record<string, number[]>): Card[] {
  return Object.entries(sets).flatMap(([deck, set]) => {
    const answers = results[deck];
    if (!answers) return [];
    return misses(deck, answers).map((index) => {
      const q = set.questions[index];
      return {
        id: cardId(deck, index),
        deck,
        subject: set.name,
        topic: set.topic,
        prompt: q.prompt,
        answer: q.choices[q.key],
        solution: q.solution,
      };
    });
  });
}

// A missed question is due until it is graded, then again when its interval
// has passed.
export const isDue = (schedule: Schedule, id: string, now: number) =>
  !schedule[id] || schedule[id].due <= now;

export function dueCards(
  results: Record<string, number[]>,
  schedule: Schedule,
  now: number,
) {
  return cards(results).filter((card) => isDue(schedule, card.id, now));
}

// A simplified SM-2 ladder. The first intervals match the Stitch reference
// (<1m, 6m, 1d, 4d); later reviews grow from the previous interval.
export function nextInterval(entry: Entry | undefined, grade: Grade) {
  const previous = entry?.interval ?? 0;
  switch (grade) {
    case "again":
      return MINUTE;
    case "hard":
      return Math.max(6 * MINUTE, Math.round(previous * 1.2));
    case "good":
      return Math.max(DAY, Math.round(previous * 2.5));
    case "easy":
      return Math.max(4 * DAY, Math.round(previous * 3.25));
  }
}

export function grade(
  schedule: Schedule,
  id: string,
  choice: Grade,
  now: number,
): Schedule {
  const interval = nextInterval(schedule[id], choice);
  return { ...schedule, [id]: { due: now + interval, interval } };
}

const units: [number, string, string][] = [
  [30 * DAY, "mo", "month"],
  [DAY, "d", "day"],
  [HOUR, "h", "hour"],
  [MINUTE, "m", "minute"],
];

// Short label on the grade button, as in the reference: <1m, 6m, 1d, 4d.
export function intervalLabel(ms: number) {
  if (ms <= MINUTE) return "<1m";
  const [size, unit] = units.find(([size]) => ms >= size)!;
  return Math.round(ms / size) + unit;
}

// The same interval in words, for accessible names and the summary.
export function intervalWords(ms: number) {
  if (ms <= MINUTE) return "under a minute";
  const [size, , word] = units.find(([size]) => ms >= size)!;
  const n = Math.round(ms / size);
  return n + " " + word + (n === 1 ? "" : "s");
}

const key = "jee.review.v1";

export function loadSchedule(storage: Pick<Storage, "getItem">): Schedule {
  const raw = storage.getItem(key);
  if (!raw) return {};
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const schedule: Schedule = {};
  for (const [id, entry] of Object.entries(value)) {
    const { due, interval } = (entry ?? {}) as Partial<Entry>;
    if (Number.isFinite(due) && Number.isFinite(interval) && interval! > 0)
      schedule[id] = { due: due!, interval: interval! };
  }
  return schedule;
}

export function saveSchedule(
  storage: Pick<Storage, "setItem">,
  schedule: Schedule,
) {
  try {
    storage.setItem(key, JSON.stringify(schedule));
    return true;
  } catch {
    return false;
  }
}

export function clearSchedule(storage: Pick<Storage, "removeItem">) {
  storage.removeItem(key);
}

// A review session: cards still to show, cards finished, and a history of
// grades for undo. Again sends the card to the back of the queue, so it comes
// back in the same session; the other grades finish it.
export type Session = {
  total: number;
  queue: string[];
  done: string[];
  log: { id: string; grade: Grade; before?: Entry; queue: string[] }[];
};

export function start(list: Card[]): Session {
  return {
    total: list.length,
    queue: list.map((c) => c.id),
    done: [],
    log: [],
  };
}

export function answer(
  session: Session,
  choice: Grade,
  before?: Entry,
): Session {
  const [id, ...rest] = session.queue;
  if (!id) return session;
  const again = choice === "again";
  return {
    total: session.total,
    queue: again ? [...rest, id] : rest,
    done: again ? session.done : [...session.done, id],
    log: [...session.log, { id, grade: choice, before, queue: session.queue }],
  };
}

export function undo(session: Session): Session {
  const last = session.log.at(-1);
  if (!last) return session;
  return {
    total: session.total,
    queue: last.queue,
    done: session.done.filter((id) => id !== last.id),
    log: session.log.slice(0, -1),
  };
}

// Restores the schedule entry the last grade replaced.
export function restore(schedule: Schedule, id: string, before?: Entry) {
  const next = { ...schedule };
  if (before) next[id] = before;
  else delete next[id];
  return next;
}

export function tally(session: Session) {
  const counts: Record<Grade, number> = { again: 0, hard: 0, good: 0, easy: 0 };
  for (const entry of session.log) counts[entry.grade]++;
  return counts;
}

// The earliest time a card of the given list comes back.
export function nextDue(list: Card[], schedule: Schedule) {
  const times = list
    .map((card) => schedule[card.id]?.due)
    .filter((t): t is number => t !== undefined);
  return times.length ? Math.min(...times) : undefined;
}
