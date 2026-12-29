import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  failure,
  isChunkFailure,
  loadingText,
  routes,
  segmentOf,
  type Route,
} from "../lib/routes";

// Every directory under app/ that holds a page, as its top-level segment.
function pageSegments(dir = "app", top?: string): Set<string> {
  const found = new Set<string>();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      for (const s of pageSegments(join(dir, entry.name), top ?? entry.name))
        found.add(s);
    } else if (entry.name === "page.tsx") found.add(top ?? "");
  }
  return found;
}

test("every page has a route-level loading skeleton and error boundary", () => {
  const segments = pageSegments();
  assert.ok(segments.size >= 15);
  assert.deepEqual([...segments].sort(), Object.keys(routes).sort());
  for (const segment of segments) {
    const dir = segment ? join("app", segment) : "app";
    const entry = routes[segment as Route] as { skeleton?: false };
    if (entry.skeleton === false) {
      assert.equal(existsSync(join(dir, "loading.tsx")), false, segment);
    } else {
      const loading = readFileSync(join(dir, "loading.tsx"), "utf8");
      assert.match(loading, new RegExp(`<RouteSkeleton route="${segment}" />`));
    }
    const error = readFileSync(join(dir, "error.tsx"), "utf8");
    assert.match(error, /^"use client";/);
    assert.match(error, new RegExp(`<RouteError route="${segment}" `));
    assert.match(error, /retry: \(\) => void/);
  }
  const global = readFileSync("app/global-error.tsx", "utf8");
  assert.match(global, /^"use client";/m);
  assert.match(global, /<html lang="en">/);
  assert.match(global, /import "\.\/globals\.css";/);
});

test("loading text names the page being opened", () => {
  assert.equal(loadingText("tutor"), "Loading Tutor…");
  assert.equal(loadingText("review"), "Loading Review…");
  for (const route of Object.keys(routes) as Route[])
    assert.match(loadingText(route), /^Loading \S.*…$/);
});

test("the root boundary names the page from its address", () => {
  assert.equal(segmentOf("/review"), "review");
  assert.equal(segmentOf("/practice/physics"), "practice");
  assert.equal(segmentOf("/"), "");
  assert.equal(segmentOf(null), "");
  assert.equal(segmentOf("/unknown/page"), "");
  assert.equal(segmentOf("/constructor"), "");
  assert.equal(segmentOf("/tutor/stream"), "tutor");
});

test("a render error offers Try again and never shows the raw message", () => {
  const error = Object.assign(new Error("db password=hunter2"), {
    digest: "4120923871",
  });
  const shown = failure("library", error);
  assert.equal(shown.title, "Library could not load");
  assert.equal(shown.action, "retry");
  assert.equal(shown.reference, "4120923871");
  assert.doesNotMatch(JSON.stringify(shown), /hunter2/);
  // Thrown non-errors and odd digests still get the generic copy.
  assert.deepEqual(failure("tutor", "boom"), {
    title: "Tutor could not load",
    message:
      "Something went wrong while showing this page. Try again, or go back to the study desk.",
    action: "retry",
    reference: undefined,
  });
  const odd = Object.assign(new Error("x"), { digest: "<script>" });
  assert.equal(failure("tutor", odd).reference, undefined);
});

test("a failed chunk download or lost connection asks for a reload", () => {
  const chunk = Object.assign(new Error("Loading chunk 812 failed."), {
    name: "ChunkLoadError",
  });
  assert.equal(isChunkFailure(chunk), true);
  assert.equal(isChunkFailure(new Error("Failed to load chunk /a.js")), true);
  assert.equal(
    isChunkFailure(
      new TypeError("Failed to fetch dynamically imported module: /x.js"),
    ),
    true,
  );
  assert.equal(isChunkFailure(new Error("Cannot read x")), false);
  assert.equal(isChunkFailure("Loading chunk 1 failed"), false);
  const shown = failure("review", chunk);
  assert.equal(shown.action, "reload");
  assert.match(shown.message, /did not download/);
  const offline = failure("review", new Error("x"), false);
  assert.equal(offline.action, "reload");
  assert.match(offline.message, /offline/);
});

test("skeletons and error pages use tokens only, never ad-hoc colours", () => {
  const files = [
    "components/RouteSkeleton.tsx",
    "components/RouteError.tsx",
    "app/global-error.tsx",
  ];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, file);
    assert.doesNotMatch(source, /(bg|text|border)-\[/, file);
  }
  const css = readFileSync("app/globals.css", "utf8");
  const rule = css.match(/\.skeleton \{[^}]*\}/)?.[0] ?? "";
  assert.match(rule, /bg-surface-2/);
  assert.doesNotMatch(rule, /#|rgb|\[/);
});

test("error boundaries stay small: no next/link in their chunks", () => {
  // Next ships every error boundary on first load, each in its own chunk, so
  // a shared import is repeated once per boundary on the page.
  const files = [
    "components/RouteError.tsx",
    "app/global-error.tsx",
    ...[...pageSegments()].map((s) =>
      join(s ? join("app", s) : "app", "error.tsx"),
    ),
  ];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /from "next\/link"/, file);
    assert.doesNotMatch(source, /import\(|next\/dynamic|\blazy\(/, file);
  }
  const source = readFileSync("components/RouteError.tsx", "utf8");
  assert.match(source, /<a className="underline" href="\/">/);
});
