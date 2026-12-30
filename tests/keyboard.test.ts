import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { WorksheetSheet } from "../components/WorksheetSheet";
import {
  QUESTION_KEYS_HINT,
  keyPress,
  questionMove,
  stopsAnswer,
  worksheetFocus,
} from "../lib/keyboard";

test("question moves step without wrapping and jump with Home and End", () => {
  const move = (key: string, index: number, count = 4) =>
    questionMove({ key }, index, count);
  assert.equal(move("ArrowDown", 0), 1);
  assert.equal(move("PageDown", 2), 3);
  assert.equal(move("ArrowDown", 3), 3);
  assert.equal(move("ArrowUp", 2), 1);
  assert.equal(move("PageUp", 1), 0);
  assert.equal(move("ArrowUp", 0), 0);
  assert.equal(move("Home", 3), 0);
  assert.equal(move("End", 0), 3);
  assert.equal(move("End", 0, 1), 0);
  assert.equal(move("ArrowDown", 0, 0), null);
  for (const key of ["Enter", " ", "Tab", "Escape", "ArrowLeft", "j"])
    assert.equal(move(key, 1), null, key);
});

test("question moves leave modified keys and IME composition alone", () => {
  for (const modifier of ["ctrlKey", "metaKey", "altKey", "shiftKey"])
    assert.equal(
      questionMove({ key: "ArrowDown", [modifier]: true }, 0, 3),
      null,
      modifier,
    );
  assert.equal(questionMove({ key: "End", isComposing: true }, 0, 3), null);
});

test("Escape stops only an answer that is being written", () => {
  assert.equal(stopsAnswer({ key: "Escape" }, true), true);
  assert.equal(stopsAnswer({ key: "Escape" }, false), false);
  assert.equal(stopsAnswer({ key: "Enter" }, true), false);
  assert.equal(stopsAnswer({ key: "Escape", shiftKey: true }, true), false);
  assert.equal(stopsAnswer({ key: "Escape", ctrlKey: true }, true), false);
  // Escape while composing cancels the IME candidate, not the answer.
  assert.equal(stopsAnswer({ key: "Escape", isComposing: true }, true), false);
});

test("key presses read composition from React and DOM events", () => {
  const base = {
    key: "Escape",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
  };
  assert.equal(
    keyPress({ ...base, nativeEvent: { isComposing: true } }).isComposing,
    true,
  );
  assert.equal(keyPress({ ...base, isComposing: true }).isComposing, true);
  assert.deepEqual(keyPress(base), { ...base, isComposing: false });
});

test("each worksheet outcome moves focus to the control with the next step", () => {
  assert.equal(worksheetFocus("invalid-topic"), "topic");
  assert.equal(worksheetFocus("invalid-count"), "count");
  assert.equal(worksheetFocus("request-failed"), "topic");
  assert.equal(worksheetFocus("pdf-failed"), "retry");
  assert.equal(worksheetFocus("retrying"), "questions");
  assert.equal(worksheetFocus("ready"), "download");
});

type Node = { type: unknown; props: Record<string, unknown>; kids: Node[] };
// Host elements only; components such as Answer are left unrendered.
function tree(node: ReactNode): Node[] {
  if (Array.isArray(node)) return node.flatMap(tree);
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Record<string, unknown>>;
  return [
    {
      type: element.type,
      props: element.props,
      kids:
        typeof element.type === "string"
          ? tree(element.props.children as ReactNode)
          : [],
    },
  ];
}
const all = (nodes: Node[]): Node[] =>
  nodes.flatMap((n) => [n, ...all(n.kids)]);

const sheet = {
  topic: "Optics",
  questions: [
    { prompt: "One" },
    { prompt: "Two", answer: "2" },
    { prompt: "Three" },
  ],
};

test("worksheet question cards are one tab stop described by the key hint", () => {
  const nodes = all(tree(WorksheetSheet({ sheet })));
  const cards = nodes.filter((n) => n.type === "article");
  assert.deepEqual(
    cards.map((c) => c.props.tabIndex),
    [0, -1, -1],
  );
  for (const card of cards) {
    assert.equal(card.props["data-question"], true);
    assert.equal(card.props["aria-describedby"], "question-keys");
  }
  const hint = nodes.find((n) => n.props.id === "question-keys")!;
  assert.equal(hint.props.className, "sr-only");
  assert.equal(hint.props.children, QUESTION_KEYS_HINT);
  // The list keeps its list role, which the platform smoke test counts on.
  const list = nodes.find((n) => n.type === "ol")!;
  assert.equal(list.props.role, undefined);
});

// Stand-ins for the card elements the list handlers read and update.
type Card = {
  tabIndex: number;
  focused: boolean;
  isCard: boolean;
  hasAttribute(name: string): boolean;
  focus(): void;
  closest(): Card | null;
};
function fakeCards(count: number) {
  const cards: Card[] = Array.from({ length: count }, (_, i) => ({
    tabIndex: i === 0 ? 0 : -1,
    focused: false,
    isCard: true,
    hasAttribute(name: string) {
      return this.isCard && name === "data-question";
    },
    focus() {
      for (const c of cards) c.focused = c === this;
    },
    closest() {
      return this;
    },
  }));
  return cards;
}
function listHandlers() {
  const list = all(tree(WorksheetSheet({ sheet }))).find(
    (n) => n.type === "ol",
  )!;
  return list.props as {
    onKeyDown: (event: object) => void;
    onFocus: (event: object) => void;
  };
}
function press(key: string, target: Card, cards: Card[], extra = {}) {
  let prevented = false;
  listHandlers().onKeyDown({
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    nativeEvent: { isComposing: false },
    target,
    currentTarget: { querySelectorAll: () => cards },
    preventDefault: () => (prevented = true),
    ...extra,
  });
  return prevented;
}

test("arrow keys, Home and End move focus and the tab stop between cards", () => {
  const cards = fakeCards(3);
  const stops = () => cards.map((c) => c.tabIndex);
  const focused = () => cards.findIndex((c) => c.focused);
  assert.equal(press("ArrowDown", cards[0], cards), true);
  assert.equal(focused(), 1);
  assert.deepEqual(stops(), [-1, 0, -1]);
  press("End", cards[1], cards);
  assert.equal(focused(), 2);
  assert.deepEqual(stops(), [-1, -1, 0]);
  press("ArrowDown", cards[2], cards);
  assert.equal(focused(), 2);
  press("Home", cards[2], cards);
  assert.equal(focused(), 0);
  assert.deepEqual(stops(), [0, -1, -1]);
  // Other keys pass through to the browser.
  assert.equal(press("Tab", cards[0], cards), false);
  assert.equal(press("ArrowDown", cards[0], cards, { shiftKey: true }), false);
  assert.deepEqual(stops(), [0, -1, -1]);
});

test("keys on Show answer keep their meaning and its focus moves the tab stop", () => {
  const cards = fakeCards(3);
  const summary = { ...cards[1], isCard: false, closest: () => cards[1] };
  assert.equal(press("ArrowDown", summary, cards), false);
  assert.equal(
    cards.some((c) => c.focused),
    false,
  );
  listHandlers().onFocus({
    target: summary,
    currentTarget: { querySelectorAll: () => cards },
  });
  assert.deepEqual(
    cards.map((c) => c.tabIndex),
    [-1, 0, -1],
  );
});

test("tutor and worksheet wire the keyboard handling", () => {
  const tutor = readFileSync("components/Tutor.tsx", "utf8");
  assert.match(
    tutor,
    /onKeyDown=\{\(e\) => tutorFocus\.onComposerKey\(e, stop\)\}/,
  );
  assert.match(tutor, /data-focus="stop-answer"\s+aria-keyshortcuts="Escape"/);
  const focus = readFileSync("components/useTutorFocus.ts", "utf8");
  assert.match(focus, /stopsAnswer\(keyPress\(event\), writing\)/);
  assert.match(focus, /focusAfterRender\("question"\);\s+stop\(\);/);
  const page = readFileSync("app/worksheet/page.tsx", "utf8");
  // Busy buttons stay focusable instead of dropping focus to the page.
  assert.match(page, /<button disabled=\{!ready\} aria-disabled=\{busy\}>/);
  assert.match(
    page,
    /ref=\{retryButton\}\s+type="button"\s+aria-disabled=\{busy\}/,
  );
  assert.doesNotMatch(page, /(?<!aria-)disabled=\{(?:!ready \|\| )?busy\}/);
  for (const outcome of [
    "invalid-topic",
    "invalid-count",
    "request-failed",
    "pdf-failed",
    "retrying",
    "ready",
  ])
    assert.match(page, new RegExp(`focusAfter\\(.*"${outcome}"`), outcome);
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(css, /disabled:opacity-40 aria-disabled:opacity-40/);
});
