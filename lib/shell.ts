// App shell commands and keyboard shortcuts. The shell in the root layout
// opens a command palette with Ctrl+K, Cmd+K or ?, and two-key "g" chords go
// straight to a page. Everything here is pure so it is unit tested without a
// DOM; components/CommandPalette.tsx wires it to the window.

export type Command = {
  id: string;
  label: string;
  href: string;
  /** The chord that runs it, as typed: "g" then this key. */
  key: string;
  keywords: string;
};

export const commands: readonly Command[] = [
  {
    id: "home",
    label: "Study desk",
    href: "/",
    key: "h",
    keywords: "home quick sets",
  },
  {
    id: "dashboard",
    label: "Today",
    href: "/dashboard",
    key: "d",
    keywords: "dashboard plan",
  },
  {
    id: "learn",
    label: "Learn",
    href: "/learn",
    key: "l",
    keywords: "lesson reader",
  },
  {
    id: "tutor",
    label: "Tutor",
    href: "/tutor",
    key: "t",
    keywords: "chat ask voice",
  },
  {
    id: "pyq",
    label: "PYQ practice",
    href: "/pyq",
    key: "p",
    keywords: "previous year questions paper",
  },
  {
    id: "assessment",
    label: "Tests",
    href: "/assessment",
    key: "a",
    keywords: "assessment mock chapter",
  },
  {
    id: "library",
    label: "Library",
    href: "/library",
    key: "b",
    keywords: "collections bookmarks notes",
  },
  {
    id: "review",
    label: "Review",
    href: "/review",
    key: "r",
    keywords: "flashcards missed history",
  },
  {
    id: "worksheet",
    label: "Worksheet",
    href: "/worksheet",
    key: "w",
    keywords: "generate pdf",
  },
  {
    id: "evaluate",
    label: "Evaluate an answer",
    href: "/evaluate",
    key: "e",
    keywords: "grading evaluation",
  },
  {
    id: "settings",
    label: "Account",
    href: "/settings",
    key: "s",
    keywords: "settings profile sign out",
  },
];

/** The chord as shown to the user, for example "G then T". */
export function chordLabel(command: Command) {
  return "G then " + command.key.toUpperCase();
}

/**
 * Commands whose label or keywords contain every word of the query, label
 * matches first: label prefix, then label substring, then keywords only.
 * Ties keep the list order.
 */
export function filterCommands(
  query: string,
  list: readonly Command[] = commands,
): Command[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [...list];
  const rank = (c: Command) => {
    const label = c.label.toLowerCase();
    const text = label + " " + c.keywords.toLowerCase();
    if (!words.every((w) => text.includes(w))) return -1;
    if (label.startsWith(words[0])) return 0;
    if (words.every((w) => label.includes(w))) return 1;
    return 2;
  };
  return list
    .map((c, i) => ({ c, i, r: rank(c) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.c);
}

/** Moves the active option with the Up and Down arrows, wrapping. */
export function moveActive(active: number, count: number, key: string) {
  if (count <= 0) return -1;
  if (key === "ArrowDown") return (active + 1) % count;
  if (key === "ArrowUp") return (active - 1 + count) % count;
  return active;
}

/** A chord waits this long for its second key. */
export const CHORD_MS = 1500;

export type Pending = { at: number } | null;

export type KeyInput = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat: boolean;
  /** Focus is in a text field, so plain keys belong to it. */
  typing: boolean;
};

export type Action =
  | { type: "palette" }
  | { type: "go"; command: Command }
  | { type: "wait" }
  | null;

/**
 * Decides what a key press does. Ctrl+K and Cmd+K open the palette anywhere,
 * including text fields. "?" and "g" chords only act outside text fields and
 * without Ctrl, Cmd or Alt, so typing and browser shortcuts are untouched.
 */
export function keyAction(
  input: KeyInput,
  pending: Pending,
  now: number,
  list: readonly Command[] = commands,
): { action: Action; pending: Pending } {
  const key = input.key.length === 1 ? input.key.toLowerCase() : input.key;
  if ((input.ctrlKey || input.metaKey) && !input.altKey && key === "k")
    return { action: { type: "palette" }, pending: null };
  if (input.typing || input.ctrlKey || input.metaKey || input.altKey)
    return { action: null, pending: null };
  if (input.repeat) return { action: null, pending };
  if (pending && now - pending.at <= CHORD_MS) {
    const command = list.find((c) => c.key === key);
    return {
      action: command ? { type: "go", command } : null,
      pending: null,
    };
  }
  if (input.key === "?") return { action: { type: "palette" }, pending: null };
  if (key === "g") return { action: { type: "wait" }, pending: { at: now } };
  return { action: null, pending: null };
}

const nonText = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/** Whether an element takes typed text, so shortcuts leave its keys alone. */
export function isTypingTarget(
  el: {
    tagName?: string;
    isContentEditable?: boolean;
    type?: string;
  } | null,
) {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  return tag === "INPUT" && !nonText.has((el.type ?? "text").toLowerCase());
}
