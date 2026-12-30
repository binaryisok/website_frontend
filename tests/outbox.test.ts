import test from "node:test";
import assert from "node:assert/strict";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import {
  enqueue,
  forgetQueue,
  isOnline,
  keepQueue,
  nextToSend,
  QUEUE_LIMIT,
  QUESTION_LIMIT,
  queuedNotice,
  recallQueue,
  remove,
  watchOnline,
  type Queued,
} from "../lib/socket/outbox";
import { forget } from "../lib/socket/memory";
import {
  OFFLINE_TITLE,
  SENDING_TITLE,
  TutorOffline,
} from "../components/TutorOffline";

function fill(count: number) {
  let queue: Queued[] = [];
  for (let i = 1; i <= count; i++) {
    const result = enqueue(queue, "Question " + i, "id-" + i);
    assert.equal(result.added, true);
    queue = result.queue;
  }
  return queue;
}

test("questions queue in the order they were sent, trimmed", () => {
  const first = enqueue([], "  Why is the sky blue?  ", "a");
  assert.deepEqual(first, {
    added: true,
    queue: [{ id: "a", text: "Why is the sky blue?" }],
  });
  const second = enqueue(first.queue, "What is torque?", "b");
  assert.deepEqual(
    second.queue.map((item) => item.id),
    ["a", "b"],
  );
  // The earlier queue is not changed.
  assert.equal(first.queue.length, 1);
  const long = enqueue([], "x".repeat(QUESTION_LIMIT + 50), "c");
  assert.equal(long.queue[0].text.length, QUESTION_LIMIT);
});

test("empty, repeated and overflowing questions are refused", () => {
  const queue = fill(2);
  assert.deepEqual(enqueue(queue, "   ", "x"), {
    added: false,
    queue,
    reason: "empty",
  });
  const again = enqueue(queue, " Question 2 ", "x");
  assert.equal(again.added, false);
  assert.equal(again.added || again.reason, "duplicate");
  assert.equal(again.queue, queue);
  const full = fill(QUEUE_LIMIT);
  const over = enqueue(full, "One more", "x");
  assert.equal(over.added || over.reason, "full");
  assert.equal(over.queue.length, QUEUE_LIMIT);
});

test("the notice says what happened and what comes next", () => {
  assert.match(queuedNotice(enqueue([], "Q", "a")), /queued.*reconnect/);
  assert.match(
    queuedNotice(enqueue(fill(2), "Q", "a")),
    /3 questions are queued and will be sent in order/,
  );
  assert.match(
    queuedNotice(enqueue(fill(1), "Question 1", "a")),
    /already queued/,
  );
  assert.match(
    queuedNotice(enqueue(fill(QUEUE_LIMIT), "Q", "a")),
    new RegExp(`${QUEUE_LIMIT} questions are already queued. Remove one`),
  );
  assert.equal(queuedNotice(enqueue([], " ", "a")), "");
});

test("removing a question keeps the rest in order", () => {
  const queue = fill(3);
  assert.deepEqual(
    remove(queue, "id-2").map((item) => item.id),
    ["id-1", "id-3"],
  );
  // An unknown id returns the same queue, so React skips a render.
  assert.equal(remove(queue, "missing"), queue);
});

test("the first question goes out only when online and the tutor is idle", () => {
  const queue = fill(2);
  assert.equal(nextToSend(queue, false, true), undefined);
  assert.equal(nextToSend(queue, true, false), undefined);
  assert.equal(nextToSend(queue, true, true), queue[0]);
  assert.equal(nextToSend([], true, true), undefined);
});

test("online state follows the online and offline window events", () => {
  const target = new EventTarget();
  const network = Object.assign(target, { navigator: { onLine: true } });
  let changes = 0;
  const stop = watchOnline(network, () => changes++);
  assert.equal(isOnline(network), true);
  network.navigator.onLine = false;
  target.dispatchEvent(new Event("offline"));
  assert.equal(isOnline(network), false);
  network.navigator.onLine = true;
  target.dispatchEvent(new Event("online"));
  assert.equal(changes, 2);
  stop();
  target.dispatchEvent(new Event("offline"));
  assert.equal(changes, 2);
  // Without a navigator, as on the server, the tutor counts as online.
  assert.equal(isOnline(undefined), true);
  assert.equal(isOnline({}), true);
});

test("the queue stays in page memory for its account until sign-out", () => {
  const queue = fill(2);
  keepQueue("a@example.com", queue);
  assert.deepEqual(recallQueue("a@example.com"), queue);
  assert.deepEqual(recallQueue("b@example.com"), []);
  keepQueue("a@example.com", []);
  assert.deepEqual(recallQueue("a@example.com"), []);
  keepQueue("a@example.com", queue);
  forgetQueue();
  assert.deepEqual(recallQueue("a@example.com"), []);
  // Signing out forgets the conversation and the queue together.
  keepQueue("a@example.com", queue);
  forget();
  assert.deepEqual(recallQueue("a@example.com"), []);
});

type Props = Record<string, unknown> & { children?: ReactNode };
function text(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean")
    return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(text).join(" ");
  if (!isValidElement(node)) return "";
  const element = node as ReactElement<Props>;
  return text(element.props.children);
}
function find(node: ReactNode, match: (props: Props) => boolean): Props[] {
  if (Array.isArray(node)) return node.flatMap((n) => find(n, match));
  if (!isValidElement(node)) return [];
  const props = (node as ReactElement<Props>).props;
  return [...(match(props) ? [props] : []), ...find(props.children, match)];
}

test("the offline card lists queued questions with a labelled Remove", () => {
  const dropped: string[] = [];
  const drop = (id: string) => dropped.push(id);
  assert.equal(TutorOffline({ online: true, queue: [], drop }), null);

  const empty = TutorOffline({ online: false, queue: [], drop });
  assert.equal(find(empty, (p) => p["data-state"] === "offline").length, 1);
  assert.match(text(empty), new RegExp(OFFLINE_TITLE));
  assert.equal(
    find(empty, (p) => p["aria-label"] === "Queued questions").length,
    0,
  );

  const queue = fill(2);
  const offline = TutorOffline({ online: false, queue, drop });
  const list = find(offline, (p) => p["aria-label"] === "Queued questions");
  assert.equal(list.length, 1);
  assert.match(text(offline), /Question 1.*Question 2/);
  const buttons = find(offline, (p) =>
    String(p["aria-label"]).startsWith("Remove queued question"),
  );
  assert.deepEqual(
    buttons.map((p) => p["aria-label"]),
    [
      "Remove queued question: Question 1",
      "Remove queued question: Question 2",
    ],
  );
  // The card is not a live region; the tutor status line announces changes.
  assert.equal(find(offline, (p) => p.role === "status").length, 0);

  const sending = TutorOffline({ online: true, queue, drop });
  assert.equal(
    find(sending, (p) => p["data-state"] === "sending-queue").length,
    1,
  );
  assert.match(text(sending), new RegExp(SENDING_TITLE));
});
