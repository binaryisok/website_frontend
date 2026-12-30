import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  EmptyState,
  Illustration,
  illustrations,
  type IllustrationName,
} from "../components/EmptyState";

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
const all = (nodes: Node[]): Node[] =>
  nodes.flatMap((n) => [n, ...all(n.children)]);
const render = (element: ReactNode) => all(tree(element));
const classes = (n: Node) => String(n.props.className ?? "").split(/\s+/);

const names = Object.keys(illustrations) as IllustrationName[];
const tokens = JSON.parse(readFileSync("design-system/tokens.json", "utf8"));
const colours = new Set(Object.keys(tokens.color.dark));

test("the set has a distinct drawing for each Library, Learn and Review state", () => {
  assert.deepEqual(names.sort(), [
    "bookmarks",
    "lesson",
    "notes",
    "review-done",
    "review-empty",
    "search",
  ]);
  const drawings = names.map((name) => illustrations[name].join(" "));
  assert.equal(new Set(drawings).size, names.length);
  for (const name of names) {
    assert.ok(illustrations[name].length > 0, name);
    for (const d of illustrations[name])
      assert.match(d, /^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]+$/, name);
  }
});

test("each illustration is decorative single-colour line art in text-3", () => {
  assert.ok(colours.has("text-3"));
  for (const name of names) {
    const nodes = render(Illustration({ name }));
    const [svg] = nodes;
    assert.equal(svg.type, "svg", name);
    assert.equal(svg.props["aria-hidden"], "true", name);
    assert.equal(svg.props["data-illustration"], name);
    assert.equal(svg.props.viewBox, "0 0 64 64");
    assert.equal(svg.props.fill, "none");
    assert.equal(svg.props.stroke, "currentColor");
    assert.ok(classes(svg).includes("text-text-3"), name);
    const paths = nodes.filter((n) => n.type === "path");
    assert.equal(paths.length, illustrations[name].length, name);
    for (const path of paths) {
      // No path sets its own colour, so the drawing stays one colour.
      assert.equal(path.props.fill, undefined, name);
      assert.equal(path.props.stroke, undefined, name);
    }
  }
});

test("an empty state is a titled card with the illustration, message and next step", () => {
  const nodes = render(
    EmptyState({
      illustration: "lesson",
      title: "No sections yet",
      message: "This lesson has no sections yet.",
      children: createElement(
        "a",
        { href: "/practice/mathematics" },
        "Practice",
      ),
    }),
  );
  const [card] = nodes;
  assert.equal(card.type, "section");
  assert.equal(card.props["data-state"], "empty");
  assert.ok(classes(card).includes("panel"));
  assert.equal(card.children[0].type, "svg");
  assert.equal(card.children[0].props["data-illustration"], "lesson");
  const heading = nodes.find((n) => n.type === "h2")!;
  assert.equal(heading.text, "No sections yet");
  assert.equal(card.props["aria-labelledby"], heading.props.id);
  const body = nodes.find((n) => n.type === "p")!;
  assert.equal(body.text, "This lesson has no sections yet.");
  assert.ok(classes(body).includes("text-text-2"));
  assert.equal(
    nodes.find((n) => n.type === "a")!.props.href,
    "/practice/mathematics",
  );
});

test("Library, Learn and Review use the set and only token colours", () => {
  const uses: Record<string, string[]> = {
    "components/Library.tsx": ["bookmarks", "notes", "search"],
    "components/Learn.tsx": ["lesson"],
    "components/History.tsx": ["review-done", "review-empty"],
  };
  for (const [file, expected] of Object.entries(uses)) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /from "\.\/EmptyState"/, file);
    for (const name of expected) assert.ok(source.includes(`"${name}"`), name);
  }
  for (const file of ["components/EmptyState.tsx", ...Object.keys(uses)]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(?:bg|text|border|stroke|fill)-\[/, file);
  }
  const source = readFileSync("components/EmptyState.tsx", "utf8");
  const used = [
    ...source.matchAll(
      /\b(?:bg|border|text)-((?:text|surface|border)[a-z0-9-]*)/g,
    ),
  ].map((m) => m[1]);
  assert.ok(used.includes("text-3"));
  for (const name of used) assert.ok(colours.has(name), name);
});
