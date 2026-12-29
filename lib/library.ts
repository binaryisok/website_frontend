import { sets } from "./questions";
import { misses } from "./history";
import { paper } from "./pyq";

export type Collection = {
  id: string;
  title: string;
  subjects: string[];
  total: number;
  solved?: number;
  href: string;
};

// Collections are built from the question sets on this browser. The backend
// has no bookmark or collection endpoints yet.
export function collections(results: Record<string, number[]>) {
  const list: Collection[] = Object.entries(sets).map(([id, set]) => ({
    id,
    title: set.topic,
    subjects: [id],
    total: set.questions.length,
    solved: results[id]
      ? set.questions.length - misses(id, results[id]).length
      : undefined,
    href: "/practice/" + id,
  }));
  const missed = Object.entries(results).filter(
    ([id, answers]) => misses(id, answers).length > 0,
  );
  if (missed.length)
    list.push({
      id: "missed",
      title: "Missed questions",
      subjects: missed.map(([id]) => id),
      total: missed.reduce(
        (sum, [id, answers]) => sum + misses(id, answers).length,
        0,
      ),
      href: "/review",
    });
  list.push({
    id: "pyq",
    title: paper.split(" · ").slice(0, 2).join(" · "),
    subjects: ["mathematics"],
    total: 1,
    href: "/pyq",
  });
  return list;
}

export function search(list: Collection[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((item) => {
    const text = [item.title, ...item.subjects.map((id) => sets[id].name)]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
