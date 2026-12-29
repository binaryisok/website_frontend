import { sets } from "./questions";
import { misses } from "./history";
import { paper } from "./pyq";

export type Test = {
  id: string;
  title: string;
  subjects: string[];
  questions: number;
  href: string;
};
export type Attempt = {
  id: string;
  title: string;
  score: number;
  total: number;
  href: string;
};
export type Recommendation = {
  title: string;
  topics: string[];
  subjects: string[];
  questions: number;
  href: string;
};

// Tests are built from the question sets bundled with the app and the
// results kept on this browser. The backend has no test, schedule or
// attempt endpoints yet.
export function chapterTests(): Test[] {
  return Object.entries(sets).map(([id, set]) => ({
    id,
    title: "Chapter test: " + set.topic,
    subjects: [id],
    questions: set.questions.length,
    href: "/practice/" + id,
  }));
}

export function mocks(): Test[] {
  return [
    {
      id: "pyq",
      title: paper.split(" · ").slice(0, 2).join(" · "),
      subjects: ["mathematics"],
      questions: 1,
      href: "/pyq",
    },
  ];
}

// Only the latest result per set is stored, so each set has one attempt.
export function attempts(results: Record<string, number[]>): Attempt[] {
  return Object.entries(results)
    .filter(([id]) => sets[id])
    .map(([id, answers]) => {
      const total = sets[id].questions.length;
      return {
        id,
        title: "Chapter test: " + sets[id].topic,
        score: total - misses(id, answers).length,
        total,
        href: "/review",
      };
    });
}

// Weak areas are attempted sets with missed questions, weakest first.
// Without any, recommend sets not yet attempted, then the sample paper.
export function recommend(results: Record<string, number[]>): Recommendation {
  const weak = Object.entries(results)
    .filter(([id, answers]) => sets[id] && misses(id, answers).length > 0)
    .map(([id, answers]) => ({
      id,
      missed: misses(id, answers).length,
      ratio: misses(id, answers).length / sets[id].questions.length,
    }))
    .sort((a, b) => b.ratio - a.ratio);
  if (weak.length)
    return {
      title: "Weak areas",
      topics: weak.map(({ id }) => sets[id].topic),
      subjects: weak.map(({ id }) => id),
      questions: weak.reduce((sum, { missed }) => sum + missed, 0),
      href: "/review",
    };
  const fresh = Object.keys(sets).filter((id) => !results[id]);
  if (fresh.length)
    return {
      title: "Chapter tests to start",
      topics: fresh.map((id) => sets[id].topic),
      subjects: fresh,
      questions: fresh.reduce((sum, id) => sum + sets[id].questions.length, 0),
      href: "/practice/" + fresh[0],
    };
  const [mock] = mocks();
  return {
    title: "Sample paper",
    topics: [mock.title],
    subjects: mock.subjects,
    questions: mock.questions,
    href: mock.href,
  };
}
