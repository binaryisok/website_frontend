// Motion audit: every animation and transition the web app ships, checked
// against the reduced-motion rule in design-system/handoff.md. The rule itself
// lives in app/globals.css (the prefers-reduced-motion block and its
// data-motion="reduce" copy for the display settings). tests/motion-audit.test.ts
// keeps this inventory in step with app/globals.css, so a new animation or
// transition fails the tests until it is listed here.

/** What the reduced-motion rule does, as written in app/globals.css. */
export const REDUCED_RULE = {
  duration: "reduced",
  transitionProperties: [
    "opacity",
    "color",
    "background-color",
    "border-color",
  ],
  iterations: 1,
  fadeKeyframes: "fade-in",
  // Entrances whose keyframes move swap to the opacity-only fade-in.
  fadeSwap: [".enter", ".flashcard", ".account dialog[open]"],
} as const;

/** Keyframes and the properties each one animates. */
export const KEYFRAMES = {
  "fade-in": ["opacity"],
  enter: ["opacity", "translate"],
  "sheet-in": ["opacity", "translate"],
  flip: ["opacity", "transform"],
  // Tailwind's animate-pulse, applied by .skeleton.
  pulse: ["opacity"],
} as const satisfies Record<string, readonly string[]>;

export type Keyframes = keyof typeof KEYFRAMES;

type Base = {
  /** Short name shown on the audit page. */
  name: string;
  /** Selector in app/globals.css, or the module for script-driven motion. */
  source: string;
  /** Where a learner sees it. */
  where: string;
};

export type Motion =
  | (Base & {
      kind: "transition";
      properties: readonly string[];
      /** Motion token, as in --duration-<token>. */
      duration: string;
      easing?: string;
    })
  | (Base & {
      kind: "animation";
      keyframes: Keyframes;
      /** Motion token, or a literal duration where no token is used. */
      duration: string;
      tokenDuration: boolean;
      easing: string;
      loop: boolean;
    })
  | (Base & { kind: "script"; reduced: string });

export const MOTIONS: readonly Motion[] = [
  {
    kind: "transition",
    name: "Control state change",
    source: "a, button, input, select, textarea, summary, .panel, .chip",
    where: "Links, buttons, fields, panels and chips on every page",
    properties: [
      "color",
      "background-color",
      "border-color",
      "text-decoration-color",
      "box-shadow",
      "opacity",
    ],
    duration: "fast",
    easing: "standard",
  },
  {
    kind: "transition",
    name: "Tab change",
    source: '[role="tab"]',
    where: "Tabs on Tests and Library",
    properties: [
      "color",
      "background-color",
      "border-color",
      "text-decoration-color",
      "box-shadow",
      "opacity",
    ],
    duration: "base",
    easing: "standard",
  },
  {
    kind: "animation",
    name: "Tutor turn entrance",
    source: ".enter",
    where: "Each new question and answer in the tutor",
    keyframes: "enter",
    duration: "base",
    tokenDuration: true,
    easing: "decelerate",
    loop: false,
  },
  {
    kind: "animation",
    name: "Account sheet",
    source: ".account dialog[open]",
    where: "Delete account confirmation on /settings",
    keyframes: "sheet-in",
    duration: "slow",
    tokenDuration: true,
    easing: "decelerate",
    loop: false,
  },
  {
    kind: "animation",
    name: "Flashcard flip",
    source: ".flashcard",
    where: "Each card face in /review/session",
    keyframes: "flip",
    duration: "flip",
    tokenDuration: true,
    easing: "standard",
    loop: false,
  },
  {
    kind: "animation",
    name: "Command palette",
    source: "dialog.palette[open]",
    where: "Ctrl+K or Cmd+K palette from the app shell",
    keyframes: "fade-in",
    duration: "fast",
    tokenDuration: true,
    easing: "decelerate",
    loop: false,
  },
  {
    kind: "animation",
    name: "Loading skeleton pulse",
    source: ".skeleton",
    where: "Route loading skeletons and the flashcard session while it loads",
    keyframes: "pulse",
    duration: "2s",
    tokenDuration: false,
    easing: "Tailwind animate-pulse curve",
    loop: true,
  },
  {
    kind: "script",
    name: "Streaming answer",
    source: "components/TutorLog.tsx",
    where: "Tutor answers while they are written",
    reduced:
      "Shows the answer up to its last finished sentence until the turn ends (revealedSentences in lib/motion.ts).",
  },
];

export type Verdict = {
  meets: boolean;
  /** What the learner gets with reduced motion on. */
  reduced: string;
  /** Things worth knowing that do not break the rule. */
  notes: string[];
};

const moving = (keyframes: Keyframes) =>
  KEYFRAMES[keyframes].some((p) => p !== "opacity");

/** Checks one motion against REDUCED_RULE. */
export function audit(motion: Motion): Verdict {
  if (motion.kind === "script")
    return { meets: true, reduced: motion.reduced, notes: [] };
  const allowed: readonly string[] = REDUCED_RULE.transitionProperties;
  if (motion.kind === "transition") {
    const kept = motion.properties.filter((p) => allowed.includes(p));
    const dropped = motion.properties.filter((p) => !allowed.includes(p));
    return {
      meets: true,
      reduced: `${kept.join(", ")} fade over 120 ms.`,
      notes: dropped.length
        ? [`${dropped.join(" and ")} change without a transition.`]
        : [],
    };
  }
  const notes: string[] = [];
  if (!motion.tokenDuration)
    notes.push(`Duration ${motion.duration} is not a motion token.`);
  const swapped = (REDUCED_RULE.fadeSwap as readonly string[]).includes(
    motion.source,
  );
  if (moving(motion.keyframes) && !swapped)
    return {
      meets: false,
      reduced: `${motion.keyframes} still moves for 120 ms; add ${motion.source} to the fade-in swap.`,
      notes,
    };
  const parts = [
    swapped
      ? `Swaps ${motion.keyframes} for an opacity-only fade-in over 120 ms`
      : `Opacity-only ${motion.keyframes} over 120 ms`,
  ];
  if (motion.loop) parts.push("plays once");
  return { meets: true, reduced: parts.join(", ") + ".", notes };
}

/** Human label for a motion's full-motion timing. */
export function timing(motion: Motion): string {
  if (motion.kind === "script") return "Per streamed frame";
  const duration =
    motion.kind === "animation" && !motion.tokenDuration
      ? motion.duration
      : `--duration-${motion.duration}`;
  const easing =
    motion.easing === undefined
      ? ""
      : motion.kind === "animation" && !motion.tokenDuration
        ? `, ${motion.easing}`
        : `, --ease-${motion.easing}`;
  const loop = motion.kind === "animation" && motion.loop ? ", repeats" : "";
  return duration + easing + loop;
}

/** What the full-motion version changes. */
export function changes(motion: Motion): string {
  if (motion.kind === "script") return "Text appears as it streams";
  if (motion.kind === "transition") return motion.properties.join(", ");
  return `${motion.keyframes}: ${KEYFRAMES[motion.keyframes].join(", ")}`;
}
