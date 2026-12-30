import test from "node:test";
import assert from "node:assert/strict";
import { chat, type Turn } from "../lib/socket/state";
import { forget, recall, remember } from "../lib/socket/memory";

function answered(id: number): Turn {
  return {
    id,
    question: "Question " + id,
    answer: "Answer " + id,
    next: 1,
    status: "complete",
  };
}

const earlier = [answered(1), answered(2)];
const sent = chat(earlier, { type: "start", id: 3, question: "Why?" });
const unavailable = "The tutor is unavailable. Try again in a minute.";

test("a sent question shows at once and is marked sending", () => {
  assert.equal(sent.length, 3);
  assert.deepEqual(sent.slice(0, 2), earlier);
  assert.equal(sent[2].question, "Why?");
  assert.equal(sent[2].status, "writing");
  assert.equal(sent[2].sending, true);
});

test("the first tutor event accepts the turn, and later ones change nothing", () => {
  const accepted = chat(sent, { type: "accepted", id: 3 });
  assert.equal(accepted.at(-1)!.sending, undefined);
  assert.equal(accepted.at(-1)!.status, "writing");
  assert.equal(chat(accepted, { type: "accepted", id: 3 }), accepted);
  // An event for another turn does not accept this one.
  assert.equal(chat(sent, { type: "accepted", id: 2 }), sent);
});

test("a failure before acceptance rolls the log back to the earlier turns", () => {
  const rolled = chat(sent, {
    type: "failed",
    id: 3,
    message: unavailable,
    rollback: true,
  });
  assert.deepEqual(rolled, earlier);
  // The next question can reuse the id, as the page derives it from the log.
  const again = chat(rolled, { type: "start", id: 3, question: "Why?" });
  assert.equal(again.at(-1)!.sending, true);
});

test("a failure after acceptance keeps the failed turn", () => {
  const accepted = chat(sent, { type: "accepted", id: 3 });
  const partial = chat(accepted, { type: "chunk", id: 3, index: 0, text: "A" });
  const failed = chat(partial, {
    type: "failed",
    id: 3,
    message: unavailable,
    rollback: true,
  });
  assert.equal(failed.length, 3);
  assert.equal(failed[2].status, "failed");
  assert.equal(failed[2].answer, "A");
  assert.equal(failed[2].error, unavailable);
});

test("a failure without rollback keeps the turn even before acceptance", () => {
  // Voice turns keep the failed turn so the recording can be uploaded again.
  const failed = chat(sent, { type: "failed", id: 3, message: unavailable });
  assert.equal(failed.length, 3);
  assert.equal(failed[2].status, "failed");
  assert.equal(failed[2].sending, undefined);
});

test("a stopped turn is settled and can no longer be rolled back", () => {
  const stopped = chat(sent, { type: "stopped", id: 3 });
  assert.equal(stopped[2].status, "stopped");
  assert.equal(stopped[2].sending, undefined);
  const action = {
    type: "failed",
    id: 3,
    message: "x",
    rollback: true,
  } as const;
  assert.equal(chat(stopped, action), stopped);
});

test("rollback on a full log brings back the oldest turn", () => {
  const full = Array.from({ length: 50 }, (_, i) => answered(i + 1));
  const pending = chat(full, { type: "start", id: 51, question: "Why?" });
  assert.equal(pending.length, 51);
  const rolled = chat(pending, {
    type: "failed",
    id: 51,
    message: unavailable,
    rollback: true,
  });
  assert.deepEqual(rolled, full);
  const accepted = chat(pending, { type: "accepted", id: 51 });
  assert.equal(accepted.length, 50);
  assert.equal(accepted[0].id, 2);
  assert.equal(accepted.at(-1)!.id, 51);
  const failed = chat(pending, {
    type: "failed",
    id: 51,
    message: unavailable,
  });
  assert.equal(failed.length, 50);
});

test("a turn still sending when the tutor closed comes back stopped", () => {
  remember("a@example.org", sent, { id: "c", cursor: 0 });
  const kept = recall("a@example.org")!;
  forget();
  assert.equal(kept.turns.at(-1)!.status, "stopped");
  assert.equal(kept.turns.at(-1)!.sending, undefined);
  assert.deepEqual(kept.conversation, { id: "", cursor: 0 });
});
