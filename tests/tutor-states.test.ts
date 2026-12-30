import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import {
  EMPTY_MESSAGE,
  EMPTY_TITLE,
  SESSION_FAILURE,
  SessionFailure,
  TurnError,
  TutorEmpty,
} from "../components/TutorStates";

type Props = Record<string, unknown> & { children?: ReactNode };
type Node = { type: unknown; props: Props; children: Node[]; text: string };

// Expands function components into a plain tree of host elements.
function tree(node: ReactNode): Node[] {
  if (node === null || node === undefined || typeof node === "boolean")
    return [];
  if (typeof node === "string" || typeof node === "number")
    return [{ type: "#text", props: {}, children: [], text: String(node) }];
  if (Array.isArray(node)) return node.flatMap((n) => tree(n));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Props>;
  if (typeof element.type === "function")
    return tree((element.type as (p: Props) => ReactNode)(element.props));
  const children = tree(element.props.children);
  return [
    {
      type: element.type,
      props: element.props,
      children,
      text: children.map((c) => c.text).join(""),
    },
  ];
}

function all(nodes: Node[]): Node[] {
  return nodes.flatMap((n) => [n, ...all(n.children)]);
}

const render = (element: ReactNode) => all(tree(element));
const glyphs = (nodes: Node[]) =>
  nodes.filter((n) => n.props["data-glyph"] === "error");
const classes = (n: Node) => String(n.props.className ?? "").split(/\s+/);

test("empty state is a titled card with the first-question guidance", () => {
  const nodes = render(TutorEmpty());
  const [card] = nodes;
  assert.equal(card.type, "section");
  assert.equal(card.props["data-state"], "empty");
  assert.ok(classes(card).includes("panel"));
  const heading = nodes.find((n) => n.type === "h2")!;
  assert.equal(heading.text, EMPTY_TITLE);
  assert.equal(card.props["aria-labelledby"], heading.props.id);
  const body = nodes.find((n) => n.type === "p")!;
  assert.equal(body.text, EMPTY_MESSAGE);
  assert.match(body.text, /^No questions yet\./);
  assert.ok(classes(body).includes("text-text-2"));
});

test("a failed turn shows its message once on the error tint with a glyph", () => {
  const message = "The tutor is unavailable. Try again in a minute.";
  const nodes = render(TurnError({ message }));
  const [row] = nodes;
  assert.equal(row.props["data-state"], "turn-error");
  for (const name of ["bg-error-container", "text-error", "rounded-sm"])
    assert.ok(classes(row).includes(name), name);
  const [glyph] = glyphs(nodes);
  assert.equal(glyph.props["aria-hidden"], "true");
  assert.equal(row.children[0], glyph);
  // Exactly one element holds the message on its own (audit finding F14).
  const holders = nodes.filter(
    (n) => n.type !== "#text" && n.text.startsWith(message),
  );
  assert.equal(holders.length, 1);
  assert.equal(row.children[1].text, message);
});

test("session failure announces the error and offers retry and sign-in", () => {
  let retried = 0;
  const retry = () => retried++;
  const nodes = render(SessionFailure({ retry }));
  assert.equal(nodes[0].props["data-state"], "session-error");
  assert.ok(classes(nodes[0]).includes("panel"));
  const alert = nodes.find((n) => n.props.role === "alert")!;
  assert.equal(alert.text, SESSION_FAILURE);
  assert.ok(classes(alert).includes("text-error"));
  assert.equal(glyphs(nodes).length, 1);
  const button = nodes.find((n) => n.type === "button")!;
  assert.equal(button.text, "Try again");
  // No type attribute, so the base styles render the primary button.
  assert.equal(button.props.type, undefined);
  (button.props.onClick as () => void)();
  assert.equal(retried, 1);
  const link = nodes.find((n) => n.props.href !== undefined)!;
  assert.equal(link.props.href, "/auth");
  assert.equal(link.text, "Return to sign in");
});

test("tutor states use design tokens only, with no ad-hoc colours", () => {
  const tokens = JSON.parse(readFileSync("design-system/tokens.json", "utf8"));
  const colours = new Set(Object.keys(tokens.color.dark));
  for (const file of [
    "components/TutorStates.tsx",
    "components/TutorLog.tsx",
    "components/Tutor.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border)-\[/, file);
  }
  const source = readFileSync("components/TutorStates.tsx", "utf8");
  const used = [...source.matchAll(/\b(?:bg|border)-([a-z][a-z0-9-]*)/g)].map(
    (m) => m[1],
  );
  assert.ok(used.length > 0);
  for (const name of used) assert.ok(colours.has(name), name);
});
