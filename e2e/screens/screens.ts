// Every screen captured into docs/screenshots/web/ by `npm run screenshots`.
// tests/screenshots.test.ts checks that each page route in app/ appears here.
export type Screen = {
  /** Address opened in the browser. */
  path: string;
  /** File name under docs/screenshots/web/<width>/. */
  file: string;
  /** Screen name for the README. */
  name: string;
  /** The page route in app/ this address renders. */
  route: string;
  /** Captured before the account is created. */
  signedOut?: true;
};

/** Directory the PNGs and their README are written to. */
export const out = "docs/screenshots/web";

export const widths = [
  { dir: "desktop", width: 1440, height: 900 },
  { dir: "mobile", width: 390, height: 844 },
] as const;

export const screens: Screen[] = [
  { path: "/", file: "home", name: "Study desk", route: "/" },
  {
    path: "/auth",
    file: "auth",
    name: "Sign in (signed out)",
    route: "/auth",
    signedOut: true,
  },
  {
    path: "/auth?mode=register",
    file: "auth-register",
    name: "Create account, age and data step (signed out)",
    route: "/auth",
    signedOut: true,
  },
  { path: "/dashboard", file: "dashboard", name: "Today", route: "/dashboard" },
  { path: "/tutor", file: "tutor", name: "Tutor", route: "/tutor" },
  {
    path: "/practice/physics",
    file: "practice-physics",
    name: "Practice: Physics",
    route: "/practice/[subject]",
  },
  {
    path: "/practice/chemistry",
    file: "practice-chemistry",
    name: "Practice: Chemistry",
    route: "/practice/[subject]",
  },
  {
    path: "/practice/mathematics",
    file: "practice-mathematics",
    name: "Practice: Mathematics",
    route: "/practice/[subject]",
  },
  { path: "/pyq", file: "pyq", name: "PYQ practice", route: "/pyq" },
  {
    path: "/assessment",
    file: "assessment",
    name: "Tests hub",
    route: "/assessment",
  },
  { path: "/learn", file: "learn", name: "Lesson", route: "/learn" },
  { path: "/library", file: "library", name: "Library", route: "/library" },
  { path: "/review", file: "review", name: "Review home", route: "/review" },
  {
    path: "/review/session",
    file: "review-session",
    name: "Flashcard review session",
    route: "/review/session",
  },
  { path: "/evaluate", file: "evaluate", name: "Grading", route: "/evaluate" },
  {
    path: "/worksheet",
    file: "worksheet",
    name: "Worksheet",
    route: "/worksheet",
  },
  { path: "/settings", file: "settings", name: "Account", route: "/settings" },
  {
    path: "/settings/display",
    file: "settings-display",
    name: "Display settings",
    route: "/settings/display",
  },
  {
    path: "/share?math2024q2=1",
    file: "share",
    name: "Shared practice result",
    route: "/share",
  },
  {
    path: "/retention",
    file: "retention",
    name: "Retention notice",
    route: "/retention",
  },
  {
    path: "/offline",
    file: "offline",
    name: "Offline page",
    route: "/offline",
  },
  {
    path: "/design",
    file: "design",
    name: "Design system gallery",
    route: "/design",
  },
  {
    path: "/design/motion",
    file: "design-motion",
    name: "Motion audit",
    route: "/design/motion",
  },
  {
    path: "/no-such-page",
    file: "not-found",
    name: "Not found (404)",
    route: "not-found",
  },
];
