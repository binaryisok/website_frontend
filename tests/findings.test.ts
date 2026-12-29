// Unit checks for the UI audit fixes in docs/ui-audit/FINDINGS.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chat, statusPrefix, type Turn } from "../lib/socket/state";
import { forget, recall, remember } from "../lib/socket/memory";

const done: Turn = {
  id: 1,
  question: "Why?",
  answer: "Because.",
  next: 1,
  status: "complete",
};
const writing: Turn = {
  id: 2,
  question: "How?",
  answer: "Fir",
  next: 1,
  status: "writing",
};

test("F5: the conversation is kept in memory for the same account only", () => {
  forget();
  remember("a@example.org", [done], { id: "c1", cursor: 4 });
  assert.equal(recall("b@example.org"), null);
  assert.deepEqual(recall("a@example.org"), {
    turns: [done],
    conversation: { id: "c1", cursor: 4 },
  });
  forget();
  assert.equal(recall("a@example.org"), null);
  remember("a@example.org", [], { id: "c2", cursor: 0 });
  assert.equal(recall("a@example.org"), null);
});

test("F5: an answer cut off by leaving the tutor comes back as stopped", () => {
  remember("a@example.org", [done, writing], { id: "c1", cursor: 6 });
  const kept = recall("a@example.org")!;
  assert.deepEqual(
    kept.turns.map((t) => t.status),
    ["complete", "stopped"],
  );
  assert.equal(kept.turns[1].answer, "Fir");
  // The cancelled stream cannot be resumed, so the next question starts over.
  assert.deepEqual(kept.conversation, { id: "", cursor: 0 });
  forget();
});

test("F5: restore fills only an empty tutor", () => {
  assert.deepEqual(chat([], { type: "restore", turns: [done] }), [done]);
  const other = { ...done, id: 3, question: "Other" };
  assert.deepEqual(chat([other], { type: "restore", turns: [done] }), [other]);
  const started = chat(chat([], { type: "restore", turns: [done] }), {
    type: "start",
    id: 2,
    question: "Next",
  });
  assert.deepEqual(
    started.map((t) => t.id),
    [1, 2],
  );
});

test("F14: a status with no answer text has no leading dot", () => {
  assert.equal(statusPrefix({ answer: "" }), "");
  assert.equal(statusPrefix({ answer: "Partial" }), " · ");
});

test("F10: the app icon uses the primary tokens", () => {
  const tokens = readFileSync("styles/tokens.css", "utf8");
  const dark = tokens.slice(0, tokens.indexOf("}"));
  const token = (name: string) =>
    dark.match(new RegExp(`--color-${name}: (#[0-9a-f]+);`))![1];
  const icon = readFileSync("app/icon.svg", "utf8");
  const colours = [...icon.matchAll(/(?:fill|stroke)="(#[0-9a-f]+)"/g)].map(
    (m) => m[1],
  );
  assert.deepEqual(colours, [token("primary"), token("on-primary")]);
});

test("F7: the recording bar has no browser progress styling", () => {
  const notes = readFileSync("components/VoiceNotes.tsx", "utf8");
  assert.doesNotMatch(notes, /<progress/);
  assert.doesNotMatch(notes, /#[0-9a-f]{3,8}\b|rgb\(|-\[#/i);
});
