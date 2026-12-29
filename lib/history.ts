import { sets } from "./questions";
import { score } from "./practice";

// Bump this namespace when question or choice order changes.
const prefix = "jee.practice.v1.";
export function loadResults(storage: Pick<Storage, "getItem">) {
  const results: Record<string, number[]> = {};
  for (const [id, set] of Object.entries(sets)) {
    const raw = storage.getItem(prefix + id);
    if (!raw) continue;
    try {
      const values: unknown = JSON.parse(raw);
      if (Array.isArray(values)) {
        score(set.questions, values);
        results[id] = values;
      }
    } catch {
      continue;
    }
  }
  return results;
}
export function misses(id: string, answers: number[]) {
  return sets[id].questions.flatMap((q, i) =>
    q.key === answers[i] ? [] : [i],
  );
}
export function saveResult(id: string, answers: number[], previous?: number[]) {
  const questions = sets[id].questions;
  let result = answers;
  if (previous) {
    const indices = misses(id, previous);
    score(
      indices.map((i) => questions[i]),
      answers,
    );
    result = previous.slice();
    indices.forEach((index, i) => {
      result[index] = answers[i];
    });
  }
  score(questions, result);
  try {
    const key = prefix + id;
    if (previous && localStorage.getItem(key) !== JSON.stringify(previous))
      return false;
    localStorage.setItem(key, JSON.stringify(result));
    return true;
  } catch {
    return false;
  }
}
export function clearResults() {
  for (const id of Object.keys(sets)) localStorage.removeItem(prefix + id);
}
