import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import postcss, { type AtRule, type Node, type Rule } from "postcss";
import defaultTheme from "tailwindcss/defaultTheme";
import {
  KEYFRAMES,
  MOTIONS,
  REDUCED_RULE,
  audit,
  changes,
  timing,
  type Motion,
} from "../lib/motionAudit";

// Keeps the /design/motion inventory true to app/globals.css: every rule that
// animates or transitions is listed with its real keyframes, tokens and
// properties, and the reduced-motion rule the audit checks against is the one
// the stylesheet applies.

const root = postcss.parse(readFileSync("app/globals.css", "utf8"));
const selector = (rule: Rule) =>
  rule.selectors.map((s) => s.trim().replace(/\s+/g, " ")).join(", ");

function inside(rule: Rule, test: (at: AtRule) => boolean) {
  for (let node: Node | undefined = rule.parent; node; node = node.parent)
    if (node.type === "atrule" && test(node as AtRule)) return true;
  return false;
}
const isReduced = (rule: Rule) =>
  inside(rule, (at) => at.params.includes("prefers-reduced-motion")) ||
  rule.selector.includes('[data-motion="reduce"]');
const isPrint = (rule: Rule) => inside(rule, (at) => at.params === "print");
const isKeyframe = (rule: Rule) =>
  inside(rule, (at) => at.name === "keyframes");

// Selector -> motion declarations, for the full-motion rules only.
const declared = new Map<string, Record<string, string>>();
root.walkRules((rule) => {
  if (isReduced(rule) || isPrint(rule) || isKeyframe(rule)) return;
  const found: Record<string, string> = {};
  rule.each((node) => {
    if (node.type === "decl" && /^(transition|animation)/.test(node.prop))
      found[node.prop] = node.value.replace(/\s+/g, " ").trim();
    if (node.type === "atrule" && node.name === "apply") {
      const animate = /\banimate-([\w-]+)/.exec(node.params);
      if (animate) found["@apply animate"] = animate[1]!;
    }
  });
  if (Object.keys(found).length) declared.set(selector(rule), found);
});

const styled = MOTIONS.filter(
  (m): m is Exclude<Motion, { kind: "script" }> => m.kind !== "script",
);
const of = (source: string) => {
  const found = declared.get(source);
  assert.ok(found, source + " in app/globals.css");
  return found;
};

test("every animated or transitioned rule in app/globals.css is in the audit", () => {
  assert.deepEqual(
    [...declared.keys()].sort(),
    styled.map((m) => m.source).sort(),
  );
  assert.equal(new Set(MOTIONS.map((m) => m.name)).size, MOTIONS.length);
});

test("transitions list their real properties, duration and easing", () => {
  const controls = of(styled[0]!.source);
  const properties = controls["transition-property"]!.split(", ");
  for (const motion of styled) {
    if (motion.kind !== "transition") continue;
    const own = of(motion.source);
    // Tabs are buttons, so they take the control properties and easing.
    assert.deepEqual(
      own["transition-property"]?.split(", ") ?? properties,
      [...motion.properties],
      motion.name,
    );
    assert.equal(
      own["transition-duration"],
      `var(--duration-${motion.duration})`,
    );
    assert.equal(
      own["transition-timing-function"] ??
        controls["transition-timing-function"],
      `var(--ease-${motion.easing})`,
    );
  }
});

test("animations list their real keyframes, duration, easing and loop", () => {
  for (const motion of styled) {
    if (motion.kind !== "animation") continue;
    const own = of(motion.source);
    if (motion.tokenDuration) {
      assert.equal(
        own.animation,
        `${motion.keyframes} var(--duration-${motion.duration}) var(--ease-${motion.easing})`,
        motion.name,
      );
      assert.equal(motion.loop, false);
    } else {
      // Tailwind utilities carry their own timing.
      const animations = defaultTheme.animation as Record<string, string>;
      const value = animations[own["@apply animate"]!];
      assert.ok(value, motion.name);
      const [name, duration] = value.split(" ");
      assert.equal(name, motion.keyframes);
      assert.equal(duration, motion.duration);
      assert.equal(value.endsWith(" infinite"), motion.loop);
    }
  }
});

test("keyframe properties match the stylesheet and Tailwind", () => {
  const found: Record<string, string[]> = {};
  root.walkAtRules("keyframes", (at) => {
    const props = new Set<string>();
    at.walkDecls((decl) => {
      props.add(decl.prop);
    });
    found[at.params] = [...props].sort();
  });
  const { pulse, ...own } = KEYFRAMES;
  assert.deepEqual(
    found,
    Object.fromEntries(
      Object.entries(own).map(([name, props]) => [name, [...props].sort()]),
    ),
  );
  assert.deepEqual(
    [
      ...new Set(
        Object.values(defaultTheme.keyframes.pulse).flatMap(Object.keys),
      ),
    ],
    [...pulse],
  );
});

test("the audited rule is the one the stylesheet applies", () => {
  const blocks: Rule[] = [];
  root.walkRules((rule) => {
    if (isReduced(rule) && !isKeyframe(rule)) blocks.push(rule);
  });
  const universal = blocks.filter((r) =>
    r.selectors.some((s) => /(^|\s)\*$/.test(s.trim())),
  );
  assert.equal(universal.length, 2, "media query and display setting");
  for (const rule of universal) {
    const decls: Record<string, string> = {};
    rule.walkDecls((d) => {
      decls[d.prop] = d.value.replace(/\s+/g, " ");
    });
    assert.equal(
      decls["animation-duration"],
      `var(--duration-${REDUCED_RULE.duration})`,
    );
    assert.equal(
      decls["transition-duration"],
      `var(--duration-${REDUCED_RULE.duration})`,
    );
    assert.equal(
      decls["animation-iteration-count"],
      String(REDUCED_RULE.iterations),
    );
    assert.equal(decls["scroll-behavior"], "auto");
    assert.deepEqual(decls["transition-property"]!.split(", "), [
      ...REDUCED_RULE.transitionProperties,
    ]);
    for (const d of Object.keys(decls))
      assert.ok(
        rule.nodes.some((n) => n.type === "decl" && n.important),
        d,
      );
  }
  const swaps = blocks.filter((r) =>
    r.nodes.some(
      (n) =>
        n.type === "decl" &&
        n.prop === "animation-name" &&
        n.value === REDUCED_RULE.fadeKeyframes,
    ),
  );
  assert.equal(swaps.length, 2);
  assert.deepEqual(
    swaps[0]!.selectors.map((s) => s.trim()),
    [...REDUCED_RULE.fadeSwap],
  );
  assert.ok(
    swaps[1]!.selector.includes(`:is(${REDUCED_RULE.fadeSwap.join(", ")})`),
  );
  assert.deepEqual(KEYFRAMES[REDUCED_RULE.fadeKeyframes], ["opacity"]);
});

test("every motion in the app meets the reduced-motion rule", () => {
  for (const motion of MOTIONS) assert.ok(audit(motion).meets, motion.name);
});

test("audit flags a moving entrance outside the fade-in swap", () => {
  const verdict = audit({
    kind: "animation",
    name: "Drawer",
    source: ".drawer",
    where: "Nowhere yet",
    keyframes: "sheet-in",
    duration: "slow",
    tokenDuration: true,
    easing: "decelerate",
    loop: false,
  });
  assert.equal(verdict.meets, false);
  assert.match(verdict.reduced, /add \.drawer to the fade-in swap/);
  assert.equal(
    audit({
      kind: "animation",
      name: "Fade",
      source: ".fade",
      where: "Nowhere yet",
      keyframes: "fade-in",
      duration: "fast",
      tokenDuration: true,
      easing: "standard",
      loop: false,
    }).meets,
    true,
  );
});

test("audit explains what reduced motion does to each kind", () => {
  const by = (name: string) => MOTIONS.find((m) => m.name === name)!;
  const controls = audit(by("Control state change"));
  assert.equal(
    controls.reduced,
    "color, background-color, border-color, opacity fade over 120 ms.",
  );
  assert.deepEqual(controls.notes, [
    "text-decoration-color and box-shadow change without a transition.",
  ]);
  assert.equal(
    audit(by("Tutor turn entrance")).reduced,
    "Swaps enter for an opacity-only fade-in over 120 ms.",
  );
  const pulse = audit(by("Loading skeleton pulse"));
  assert.equal(pulse.reduced, "Opacity-only pulse over 120 ms, plays once.");
  assert.deepEqual(pulse.notes, ["Duration 2s is not a motion token."]);
  assert.equal(
    timing(by("Account sheet")),
    "--duration-slow, --ease-decelerate",
  );
  assert.equal(
    timing(by("Loading skeleton pulse")),
    "2s, Tailwind animate-pulse curve, repeats",
  );
  assert.equal(changes(by("Flashcard flip")), "flip: opacity, transform");
});

test("the streaming answer honours reduced motion in the tutor log", () => {
  const log = readFileSync("components/TutorLog.tsx", "utf8");
  assert.match(log, /reduced && turn\.status === "writing"/);
  assert.match(log, /revealedSentences\(turn\.answer\)/);
});

test("no component adds motion outside app/globals.css", () => {
  function files(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? files(join(dir, e.name))
        : /\.tsx?$/.test(e.name)
          ? [join(dir, e.name)]
          : [],
    );
  }
  for (const file of [...files("app"), ...files("components")]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(
      source,
      /className=[{(\s"'`]*[^>]*?\b(?:transition|(?:animate|transition|duration|ease|delay)-[\w[]+)|behavior:\s*["']smooth|\.animate\(|style=\{\{[^}]*\b(?:transition|animation)/,
      file,
    );
  }
});
