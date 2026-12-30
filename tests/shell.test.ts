import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CHORD_MS,
  chordLabel,
  commands,
  filterCommands,
  isTypingTarget,
  keyAction,
  moveActive,
  type KeyInput,
} from "../lib/shell";
import { routes } from "../lib/routes";

const press = (key: string, extra: Partial<KeyInput> = {}): KeyInput => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  repeat: false,
  typing: false,
  ...extra,
});

test("every command opens a real page and has its own chord key", () => {
  const segments = Object.keys(routes);
  for (const c of commands) {
    assert.ok(segments.includes(c.href.split("/")[1]), c.href);
    assert.match(c.key, /^[a-z]$/, c.id);
  }
  const keys = commands.map((c) => c.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(new Set(commands.map((c) => c.href)).size, commands.length);
  // "k" would clash with the palette shortcut's letter.
  assert.ok(!keys.includes("k") && !keys.includes("g"));
  assert.equal(chordLabel(commands.find((c) => c.id === "tutor")!), "G then T");
});

test("filtering matches every word and ranks label matches first", () => {
  assert.equal(filterCommands("").length, commands.length);
  assert.equal(filterCommands("   ").length, commands.length);
  assert.deepEqual(
    filterCommands("LIB").map((c) => c.id),
    ["library"],
  );
  // Label prefix matches, then other label matches, then keyword matches,
  // each in list order.
  assert.deepEqual(
    filterCommands("t").map((c) => c.id),
    [
      "dashboard",
      "tutor",
      "assessment",
      "home",
      "pyq",
      "worksheet",
      "evaluate",
      "settings",
      "library",
      "review",
    ],
  );
  assert.deepEqual(
    filterCommands("mock").map((c) => c.id),
    ["assessment"],
  );
  assert.deepEqual(
    filterCommands("year paper").map((c) => c.id),
    ["pyq"],
  );
  assert.deepEqual(filterCommands("organic chemistry"), []);
});

test("arrow keys wrap through the options", () => {
  assert.equal(moveActive(0, 3, "ArrowDown"), 1);
  assert.equal(moveActive(2, 3, "ArrowDown"), 0);
  assert.equal(moveActive(0, 3, "ArrowUp"), 2);
  assert.equal(moveActive(1, 3, "Home"), 1);
  assert.equal(moveActive(0, 0, "ArrowDown"), -1);
});

test("Ctrl+K and Cmd+K open the palette, even while typing", () => {
  for (const extra of [{ ctrlKey: true }, { metaKey: true }]) {
    for (const key of ["k", "K"])
      assert.deepEqual(
        keyAction(press(key, { ...extra, typing: true }), null, 0).action,
        { type: "palette" },
      );
  }
  assert.equal(
    keyAction(press("k", { ctrlKey: true, altKey: true }), null, 0).action,
    null,
  );
  assert.equal(keyAction(press("k"), null, 0).action, null);
});

test("? opens the palette outside text fields only", () => {
  assert.deepEqual(keyAction(press("?"), null, 0).action, { type: "palette" });
  assert.equal(keyAction(press("?", { typing: true }), null, 0).action, null);
});

test("g then a letter opens a page within the chord window", () => {
  const first = keyAction(press("g"), null, 1000);
  assert.deepEqual(first, { action: { type: "wait" }, pending: { at: 1000 } });
  const second = keyAction(press("t"), first.pending, 1000 + CHORD_MS);
  assert.equal(second.pending, null);
  assert.equal(
    second.action?.type === "go" && second.action.command.href,
    "/tutor",
  );
  // Upper case after Shift still matches.
  const upper = keyAction(press("R"), { at: 0 }, 10);
  assert.equal(
    upper.action?.type === "go" && upper.action.command.id,
    "review",
  );
});

test("chords expire, ignore unknown letters, modifiers and text fields", () => {
  assert.deepEqual(keyAction(press("t"), { at: 0 }, CHORD_MS + 1), {
    action: null,
    pending: null,
  });
  assert.deepEqual(keyAction(press("x"), { at: 0 }, 10), {
    action: null,
    pending: null,
  });
  assert.equal(keyAction(press("t"), null, 10).action, null);
  assert.deepEqual(keyAction(press("g", { typing: true }), null, 0), {
    action: null,
    pending: null,
  });
  for (const mod of ["ctrlKey", "metaKey", "altKey"] as const)
    assert.deepEqual(keyAction(press("g", { [mod]: true }), null, 0), {
      action: null,
      pending: null,
    });
  // Typing in a field cancels a pending chord.
  assert.equal(
    keyAction(press("t", { typing: true }), { at: 0 }, 10).pending,
    null,
  );
  // A held key's repeats neither start nor finish a chord.
  assert.deepEqual(keyAction(press("g", { repeat: true }), null, 0), {
    action: null,
    pending: null,
  });
  assert.deepEqual(keyAction(press("t", { repeat: true }), { at: 0 }, 10), {
    action: null,
    pending: { at: 0 },
  });
});

test("text fields are typing targets; buttons and choices are not", () => {
  assert.equal(isTypingTarget(null), false);
  assert.equal(isTypingTarget({ tagName: "TEXTAREA" }), true);
  assert.equal(isTypingTarget({ tagName: "select" }), true);
  assert.equal(
    isTypingTarget({ tagName: "DIV", isContentEditable: true }),
    true,
  );
  for (const type of ["text", "search", "email", "password", "number"])
    assert.equal(isTypingTarget({ tagName: "INPUT", type }), true, type);
  assert.equal(isTypingTarget({ tagName: "INPUT" }), true);
  for (const type of ["radio", "checkbox", "submit", "button", "range"])
    assert.equal(isTypingTarget({ tagName: "INPUT", type }), false, type);
  assert.equal(isTypingTarget({ tagName: "BUTTON" }), false);
  assert.equal(isTypingTarget({ tagName: "A" }), false);
});

test("the shell sits in the root layout and uses design tokens only", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.match(layout, /<AppShell>\{children\}<\/AppShell>/);
  const source = readFileSync("components/AppShell.tsx", "utf8");
  assert.match(source, /^"use client";/);
  assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  assert.doesNotMatch(source, /(?:bg|text|border|ring|outline)-\[/);
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(
    css,
    /dialog\.palette\[open\] \{\s*animation: fade-in var\(--duration-fast\)/,
  );
  assert.match(
    css,
    /dialog\.palette::backdrop \{\s*background: var\(--color-scrim\);/,
  );
});
