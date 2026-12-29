import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import { streamTurn } from "../lib/socket/transport.ts";

test(
  "a dropped socket resumes the same turn without duplicating the first delta",
  { timeout: 8000 },
  async (t) => {
    const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
    t.after(() => server.close());
    await once(server, "listening");
    const conversation = { id: randomUUID(), cursor: 0 };
    const turn = {
      type: "text",
      text: "Why?",
      client_message_id: randomUUID(),
    };
    const cursors = [],
      received = [],
      submitted = [];
    server.on("connection", (socket) => {
      socket.on("message", (raw) => {
        const message = JSON.parse(raw.toString());
        const send = (event) => socket.send(JSON.stringify(event));
        if (message.type === "auth") {
          cursors.push(message.last_event_id ?? 0);
          send({ type: "ready", conversation_id: conversation.id });
          return;
        }
        submitted.push(message);
        const first = {
          client_message_id: turn.client_message_id,
          event_id: 1,
          type: "delta",
          data: "One",
        };
        send(first);
        if (submitted.length === 1) return socket.terminate();
        send({ ...first, event_id: 2, data: " two" });
        send({
          client_message_id: turn.client_message_id,
          event_id: 3,
          type: "done",
        });
      });
    });
    await new Promise((resolve, reject) => {
      const stop = streamTurn(
        "ws://127.0.0.1:" + server.address().port,
        randomUUID(),
        conversation,
        turn,
        (event) => {
          if (event.type === "done") resolve();
          else received.push(event.data);
        },
        reject,
      );
      t.after(stop);
    });
    assert.deepEqual(cursors, [0, 1]);
    assert.deepEqual(submitted, [turn, turn]);
    assert.deepEqual(received, ["One", " two"]);
    assert.equal(conversation.cursor, 3);
  },
);
