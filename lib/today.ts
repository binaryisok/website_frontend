import { sets } from "./questions";
import { misses } from "./history";
import { lessons, progress, type Lesson } from "./lessons";
import { decks, plural, summary } from "./review";
import type { Schedule } from "./flashcards";

// View model for the Today screen (Stitch 01-home-today, J0-02). The backend
// has no profile, roadmap, mastery or flashcard endpoints, so everything here
// comes from the bundled lesson and sets and from browser storage.

export const lesson: Lesson = lessons["maxima-minima"];

export function greeting(hour?: number) {
  if (hour === undefined) return "Welcome back";
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

export type PlanItem = {
  kind: "Lesson" | "Practice" | "Review";
  label: string;
  href: string;
  done: boolean;
};
export type Ring = { id: string; name: string; percent?: number };
export type Today = {
  firstDay: boolean;
  continueLearning: {
    title: string;
    subject: string;
    href: string;
    percent: number;
  };
  due: { count: number; minutes: number; href: string };
  plan: PlanItem[];
  mastery: Ring[];
};

// `section` is the saved lesson section, undefined if the lesson is unopened.
export function today(
  results: Record<string, number[]>,
  section: number | undefined,
  schedule: Schedule = {},
  now = 0,
): Today {
  const ids = Object.keys(sets);
  const attempted = ids.filter((id) => results[id]);
  const reviews = summary(decks(results, schedule, now));
  const last = lesson.sections.length - 1;
  const next = ids.find((id) => !results[id]);
  const practice = next ?? ids[0];
  return {
    firstDay: section === undefined && attempted.length === 0,
    continueLearning: {
      title: lesson.title,
      subject: lesson.subject,
      href: "/learn",
      percent: section === undefined ? 0 : progress(lesson, section),
    },
    due: {
      count: reviews.due,
      minutes: reviews.minutes,
      href: reviews.due ? "/review/session" : "/review",
    },
    plan: [
      {
        kind: "Lesson",
        label: lesson.title,
        href: "/learn",
        done: section === last,
      },
      {
        kind: "Practice",
        label:
          plural(sets[practice].questions.length, "question") +
          " on " +
          sets[practice].topic,
        href: "/practice/" + practice,
        done: next === undefined,
      },
      {
        kind: "Review",
        label: reviews.due
          ? plural(reviews.due, "missed question")
          : "Missed questions",
        href: reviews.due ? "/review/session" : "/review",
        done: attempted.length > 0 && reviews.due === 0,
      },
    ],
    mastery: ids.map((id) => ({
      id,
      name: sets[id].name,
      percent: results[id]
        ? Math.round(
            100 * (1 - misses(id, results[id]).length / results[id].length),
          )
        : undefined,
    })),
  };
}

export const dueLabel = (due: Today["due"]) =>
  due.count ? due.count + " due · ~" + due.minutes + " min" : "All caught up";
