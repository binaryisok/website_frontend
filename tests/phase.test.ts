import test from "node:test";
import assert from "node:assert/strict";
import { activity, chat, phase } from "../lib/socket/state";

const started = chat([], { type: "start", id: 1, question: "Why?" });
const chunk = { type: "chunk", id: 1, index: 0, text: "First" } as const;

test("empty state before the first question", () => {
  assert.equal(phase(undefined, false), "empty");
  assert.equal(phase(undefined, true), "empty");
  assert.equal(activity(undefined), null);
});

test("loading state until the first answer text arrives", () => {
  assert.equal(phase(started.at(-1), false), "loading");
  assert.equal(phase(chat(started, chunk).at(-1), false), "streaming");
});

test("slow-response state while a stalled turn is writing", () => {
  assert.equal(phase(started.at(-1), true), "slow");
  assert.equal(phase(chat(started, chunk).at(-1), true), "slow");
  const complete = chat(started, { type: "complete", id: 1 });
  assert.equal(phase(complete.at(-1), true), "complete");
  // New content changes the activity key, which restarts the slow timer.
  const voice = chat([], { type: "start", id: 1, question: "Voice question" });
  const keys = [
    activity(started.at(-1)),
    activity(chat(started, chunk).at(-1)),
    activity(chat(voice, { type: "transcript", id: 1, text: "Hi" }).at(-1)),
  ];
  assert.equal(new Set(keys).size, 3);
  assert.equal(activity(complete.at(-1)), null);
});

test("error state keeps the message and ignores late frames", () => {
  const partial = chat(started, chunk);
  const failed = chat(partial, {
    type: "failed",
    id: 1,
    message: "Connection closed. Try again.",
  });
  const last = failed.at(-1)!;
  assert.equal(last.status, "failed");
  assert.equal(last.error, "Connection closed. Try again.");
  assert.equal(last.answer, "First");
  assert.equal(phase(last, true), "error");
  assert.equal(activity(last), null);
  assert.equal(chat(failed, { ...chunk, index: 1 }), failed);
  assert.equal(chat(failed, { type: "complete", id: 1 }), failed);
  // A retry starts a new turn after the failed one.
  const retried = chat(failed, { type: "start", id: 2, question: "Why?" });
  assert.equal(phase(retried.at(-1), false), "loading");
  assert.equal(retried.length, 2);
});

test("stopped turns are not reported as errors", () => {
  const stopped = chat(started, { type: "stopped", id: 1 });
  assert.equal(phase(stopped.at(-1), false), "stopped");
  assert.equal(stopped.at(-1)!.error, undefined);
});
