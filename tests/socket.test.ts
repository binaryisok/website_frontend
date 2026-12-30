import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { connect, streamTurn } from "../lib/socket/transport";
import { chat } from "../lib/socket/state";
import { speechBuffer, dictate } from "../lib/socket/audio";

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

import { encode, decode } from "../lib/socket/audio";
import { randomUUID } from "node:crypto";
import Ajv from "ajv";
import clientSchema from "../contracts/tutor/client.json";
test("PCM clips signed samples and preserves little-endian order", () => {
  const audio = encode(Float32Array.from([-2, -0.5, 0, 0.5, 2]));
  assert.equal(
    Buffer.from(audio, "base64").toString("hex"),
    "008000c000000040ff7f",
  );
  assert.deepEqual([...decode(audio)], [-1, -0.5, 0, 0.5, 32767 / 32768]);
  assert.throws(() => decode("AA=="));
});
test("authenticates, resumes at the cursor and ignores duplicate events", async () => {
  const sockets: WebSocket[] = [];
  const valid = new Ajv().compile(clientSchema);
  const sent: unknown[] = [],
    received: number[] = [];
  const conversation = { id: randomUUID(), cursor: 0 };
  const progress: string[] = [];
  const token = randomUUID();
  const turn = {
    type: "text",
    text: "why",
    client_message_id: randomUUID(),
  } as const;
  const stop = streamTurn(
    "ws://localhost",
    token,
    conversation,
    turn,
    (event) => received.push(event.event_id),
    assert.fail,
    () => {
      const socket = {
        readyState: 1,
        close() {},
        send(raw: string) {
          const frame = JSON.parse(raw);
          assert.ok(valid(frame));
          sent.push(frame);
        },
      } as WebSocket;
      sockets.push(socket);
      return socket;
    },
    (message) => progress.push(message),
  );
  function ready() {
    const active = sockets.at(-1)!;
    active.onopen!(new Event("open"));
    active.onmessage!(
      new MessageEvent("message", {
        data: JSON.stringify({
          type: "ready",
          conversation_id: conversation.id,
        }),
      }),
    );
  }
  function send(event_id: number, type: string) {
    sockets.at(-1)!.onmessage!(
      new MessageEvent("message", {
        data: JSON.stringify({
          type,
          event_id,
          client_message_id: turn.client_message_id,
          ...(type === "delta" ? { data: "text" } : {}),
        }),
      }),
    );
  }
  ready();
  send(1, "delta");
  sockets[0].onclose!({ code: 1006 } as CloseEvent);
  assert.match(progress.at(-1)!, /Reconnecting/);
  await wait(550);
  ready();
  send(1, "delta");
  send(2, "done");
  stop();
  assert.equal(progress.at(-1), "");
  assert.deepEqual(sent[2], {
    type: "auth",
    access_token: token,
    conversation_id: conversation.id,
    last_event_id: 1,
  });
  assert.deepEqual(sent[3], turn);
  assert.deepEqual(received, [1, 2]);
});
test("a malformed server event closes the stream without moving its cursor", () => {
  const conversation = { id: randomUUID(), cursor: 0 };
  const socket = {
    close() {},
    readyState: 1,
    send() {},
  } as unknown as WebSocket;
  let error = "";
  streamTurn(
    "ws://localhost",
    randomUUID(),
    conversation,
    { type: "text", text: "why", client_message_id: randomUUID() },
    () => assert.fail(),
    (message) => {
      error = message;
    },
    () => socket,
  );
  socket.onmessage!(
    new MessageEvent("message", {
      data: JSON.stringify({ type: "delta", event_id: 1 }),
    }),
  );
  assert.match(error, /could not be read/);
  assert.equal(conversation.cursor, 0);
});

test("policy close terminates transport and suppresses retry", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const open = t.mock.fn(() => ({ close() {} }) as WebSocket);
  const statuses: string[] = [];
  const connection = connect(
    "ws://localhost",
    () => assert.fail(),
    (s) => statuses.push(s),
    open,
  );
  open.mock.calls[0].result!.onclose!({ code: 1008 } as CloseEvent);
  t.mock.timers.tick(10000);
  assert.deepEqual(statuses, ["closed"]);
  assert.equal(open.mock.callCount(), 1);
  connection.close();
});
test("voice state joins transcripts and freezes the completed turn", () => {
  let turns = chat([], { type: "start", id: 1, question: "Voice question" });
  for (const text of ["Explain ", "gravity"])
    turns = chat(turns, { type: "transcript", id: 1, text });
  turns = chat(turns, { type: "complete", id: 1 });
  assert.equal(turns[0].question, "Explain gravity");
  assert.equal(chat(turns, { type: "transcript", id: 1, text: "late" }), turns);
});
test("audio queues adjacent PCM buffers then resynchronizes after underrun", async (t) => {
  const { playback, encode } = await import("../lib/socket/audio");
  const starts: number[] = [];
  const close = t.mock.fn();
  const suspend = t.mock.fn();
  const resume = t.mock.fn();
  let time = 0;
  class Context {
    suspend = suspend;
    resume = resume;
    get currentTime() {
      return time;
    }
    createBuffer(channels: number, length: number, rate: number) {
      assert.deepEqual([channels, length, rate], [1, 2400, 24000]);
      return {
        duration: length / rate,
        getChannelData: () => new Float32Array(length),
      };
    }
    createBufferSource() {
      return {
        connect() {},
        start(at: number) {
          starts.push(at);
        },
      };
    }
    close = close;
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, "AudioContext");
  Object.defineProperty(globalThis, "AudioContext", {
    configurable: true,
    value: Context,
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "AudioContext", original);
    else Reflect.deleteProperty(globalThis, "AudioContext");
  });
  const player = playback();
  assert.throws(() => player.push(""), /Empty PCM/);
  const data = encode(new Float32Array(2400));
  player.push(data);
  await player.pause();
  player.push(data);
  await player.resume();
  assert.equal(suspend.mock.callCount(), 1);
  assert.equal(resume.mock.callCount(), 1);
  time = 3;
  player.push(data);
  player.stop();
  assert.deepEqual(starts, [0.01, 0.11, 3.01]);
  assert.equal(close.mock.callCount(), 1);
});

test("socket construction failure releases the pending turn", async () => {
  const errors: string[] = [];
  streamTurn(
    "invalid",
    randomUUID(),
    { id: randomUUID(), cursor: 0 },
    { type: "text", text: "why", client_message_id: randomUUID() },
    () => assert.fail(),
    (message) => errors.push(message),
    () => {
      throw Error();
    },
  );
  await Promise.resolve();
  assert.deepEqual(errors, ["The connection to the tutor closed. Try again."]);
});

test("a full minute fits the voice contract and relay body limit", () => {
  const turn = {
    type: "voice",
    audio: encode(new Float32Array(16000 * 60)),
    client_message_id: randomUUID(),
  };
  const valid = new Ajv().compile(clientSchema);
  assert.ok(valid(turn));
  assert.ok(
    Buffer.byteLength(
      JSON.stringify({
        email: "student@example.org",
        conversation: { id: randomUUID(), cursor: 0 },
        turn,
      }),
    ) <= 2600000,
  );
  assert.equal(valid({ ...turn, audio: turn.audio + "AAAA" }), false);
});

test("an expired session close asks for sign-in without replaying the question", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const open = t.mock.fn(() => ({ close() {} }) as WebSocket);
  const errors: string[] = [];
  streamTurn(
    "ws://localhost",
    randomUUID(),
    { id: randomUUID(), cursor: 0 },
    { type: "text", text: "Why?", client_message_id: randomUUID() },
    () => assert.fail(),
    (message) => errors.push(message),
    open,
  );
  open.mock.calls[0].result!.onclose!({ code: 4401 } as CloseEvent);
  t.mock.timers.tick(120000);
  assert.equal(open.mock.callCount(), 1);
  assert.deepEqual(errors, [
    "Your tutor session has ended. Retry, or sign in again.",
  ]);
});
