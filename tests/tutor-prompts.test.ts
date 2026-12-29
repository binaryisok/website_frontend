import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { sets, tutorPrompts } from "../lib/questions";
import { subjectFor } from "../lib/prompts";

test("tutor prompts list every practice question without its answer", () => {
  const prompts = tutorPrompts();
  const questions = Object.values(sets).flatMap((s) => s.questions);
  assert.deepEqual(
    prompts.map((p) => p.prompt),
    questions.map((q) => q.prompt),
  );
  for (const p of prompts) {
    assert.deepEqual(Object.keys(p).sort(), ["name", "prompt", "subject"]);
    assert.equal(sets[p.subject].name, p.name);
  }
});

test("the tutor finds the subject of a practice question", () => {
  const prompts = tutorPrompts();
  const [id, set] = Object.entries(sets)[1];
  assert.deepEqual(subjectFor(prompts, set.questions[0].prompt), {
    subject: id,
    name: set.name,
    prompt: set.questions[0].prompt,
  });
  assert.equal(subjectFor(prompts, "What is a vector?"), undefined);
  assert.equal(subjectFor(prompts), undefined);
});

// Relative modules a file imports at runtime; `import type` is erased.
function imports(file: string): string[] {
  const source = readFileSync(file, "utf8");
  return [...source.matchAll(/^import (?!type )[^;]*?from "(\.[^"]+)"/gms)].map(
    ([, path]) => {
      const base = join(dirname(file), path);
      for (const ext of [".ts", ".tsx", "/index.ts"])
        try {
          readFileSync(base + ext);
          return base + ext;
        } catch {}
      throw Error(`${file}: cannot resolve ${path}`);
    },
  );
}

test("the tutor client bundle does not import the question bank", () => {
  const page = readFileSync("app/tutor/page.tsx", "utf8");
  assert.doesNotMatch(page, /"use client"/);
  assert.match(readFileSync("components/Tutor.tsx", "utf8"), /^"use client";/);
  const seen = new Set<string>();
  const queue = ["components/Tutor.tsx"];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    // Server actions reach the client as references, not as code.
    if (/^"use server";/.test(readFileSync(file, "utf8"))) continue;
    queue.push(...imports(file));
  }
  assert.ok(seen.has("components/TutorSuggestions.tsx"));
  assert.ok(seen.has("lib/prompts.ts"));
  assert.ok(!seen.has("lib/questions.ts"), [...seen].join(", "));
});
