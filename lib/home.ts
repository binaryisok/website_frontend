// The study tools the landing page lists below the quick sets. Each opens a
// page route; tests/home.test.ts checks that each one exists in app/ and is
// also reachable from the command palette (lib/shell.ts).
export type Tool = {
  id: string;
  label: string;
  href: string;
  /** One line under the label, read as the link's description. */
  about: string;
};

export const tools: readonly Tool[] = [
  {
    id: "pyq",
    label: "PYQ practice",
    href: "/pyq",
    about: "A sample past paper, scored as you go.",
  },
  {
    id: "learn",
    label: "Learn: Maxima and Minima",
    href: "/learn",
    about: "A short lesson with worked examples and a concept check.",
  },
  {
    id: "tests",
    label: "Tests",
    href: "/assessment",
    about: "Mocks, chapter tests and your history.",
  },
  {
    id: "library",
    label: "Library",
    href: "/library",
    about: "Every practice set in one place.",
  },
  {
    id: "review",
    label: "My review",
    href: "/review",
    about: "Missed questions, ready to retry.",
  },
  {
    id: "worksheet",
    label: "Worksheet",
    href: "/worksheet",
    about: "Generate a printable set on any topic.",
  },
  {
    id: "evaluate",
    label: "Evaluate an answer",
    href: "/evaluate",
    about: "Paste a written answer for AI grading.",
  },
];
