import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { connect, streamText } from "../lib/socket/transport";
import { chat } from "../lib/socket/state";
import { speechBuffer, dictate } from "../lib/socket/audio";
import { examples, explain } from "../lib/tutor";

test("reconnects after interruption without replay, disposes pending retry", async () => {
  const sockets: WebSocket[] = [];
  const statuses: string[] = [];
  const client = connect(
    "ws://localhost",
    () => {},
    (s) => statuses.push(s),
    () => {
      const socket = { close() {}, readyState: 0 } as WebSocket;
      sockets.push(socket);
      return socket;
    },
    1,
  );
  assert.equal(client.send("question"), false);
  sockets[0].onclose!({ code: 1006 } as CloseEvent);
  await wait(15);
  assert.equal(sockets.length, 2);
  sockets[1].onopen!(new Event("open"));
  sockets[1].onclose!({ code: 1006 } as CloseEvent);
  client.close();
  await wait(15);
  assert.equal(sockets.length, 2);
  assert.deepEqual(statuses, ["retrying", "online", "retrying"]);
});
test("cancel suppresses queued chunks and completion", async () => {
  let count = 0;
  streamText(
    "one two",
    () => count++,
    () => count++,
  )();
  await wait(100);
  assert.equal(count, 0);
});
test("only ordered chunks for active turn are applied", () => {
  const start = chat([], { type: "start", question: "why", id: 1 });
  const chunk = { type: "chunk", id: 1, index: 0, text: "first" } as const;
  const next = chat(start, chunk);
  assert.equal(next[0].answer, "first");
  for (const event of [
    chunk,
    { ...chunk, index: 2 },
    { ...chunk, id: 2, index: 1 },
  ])
    assert.equal(chat(next, event), next);
  const stopped = chat(next, { type: "stopped", id: 1 });
  assert.equal(chat(stopped, { ...chunk, index: 1 }), stopped);
});
test("speech buffers decimals and flushes final fragments", () => {
  const output: string[] = [];
  const add = speechBuffer((s) => output.push(s));
  add("0.001 ");
  add("M. ");
  add("Answer", true);
  assert.deepEqual(output, ["0.001 M.", "Answer"]);
});
test("mic denial survives end event", () => {
  const mic = { start() {} } as SpeechRecognition;
  const errors: string[] = [];
  dictate(
    mic,
    () => assert.fail(),
    (e) => errors.push(e ?? ""),
  );
  mic.onerror!({ error: "not-allowed" } as SpeechRecognitionErrorEvent);
  mic.onend!(new Event("end"));
  assert.equal(errors.length, 1);
  assert.match(errors[0], /denied/);
});
test("all examples and follow-up hints resolve", () => {
  examples.forEach((q, index) => {
    assert.ok(explain(q.prompt).text.includes(q.solution));
    assert.equal(explain("hint", index).index, index);
  });
  assert.equal(explain("unknown").index, undefined);
});
