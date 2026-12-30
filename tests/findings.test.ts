// Unit checks for the UI audit fixes in docs/ui-audit/FINDINGS.md.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chat, statusPrefix, type Turn } from "../lib/socket/state";
import { forget, recall, remember, restoredError } from "../lib/socket/memory";

const done: Turn = {
  id: 1,
  question: "Why?",
  answer: "Because.",
  next: 1,
  status: "complete",
};
const writing: Turn = {
  id: 2,
  question: "How?",
  answer: "Fir",
  next: 1,
  status: "writing",
};

test("F5: the conversation is kept in memory for the same account only", () => {
  forget();
  remember("a@example.org", [done], { id: "c1", cursor: 4 });
  assert.equal(recall("b@example.org"), null);
  assert.deepEqual(recall("a@example.org"), {
    turns: [done],
    conversation: { id: "c1", cursor: 4 },
  });
  forget();
  assert.equal(recall("a@example.org"), null);
  remember("a@example.org", [], { id: "c2", cursor: 0 });
  assert.equal(recall("a@example.org"), null);
});

test("F5: an answer cut off by leaving the tutor comes back as stopped", () => {
  remember("a@example.org", [done, writing], { id: "c1", cursor: 6 });
  const kept = recall("a@example.org")!;
  assert.deepEqual(
    kept.turns.map((t) => t.status),
    ["complete", "stopped"],
  );
  assert.equal(kept.turns[1].answer, "Fir");
  // The cancelled stream cannot be resumed, so the next question starts over.
  assert.deepEqual(kept.conversation, { id: "", cursor: 0 });
  forget();
});

test("F5: restore fills only an empty tutor", () => {
  assert.deepEqual(chat([], { type: "restore", turns: [done] }), [done]);
  const other = { ...done, id: 3, question: "Other" };
  assert.deepEqual(chat([other], { type: "restore", turns: [done] }), [other]);
  const started = chat(chat([], { type: "restore", turns: [done] }), {
    type: "start",
    id: 2,
    question: "Next",
  });
  assert.deepEqual(
    started.map((t) => t.id),
    [1, 2],
  );
});

test("F14: a status with no answer text has no leading dot", () => {
  assert.equal(statusPrefix({ answer: "" }), "");
  assert.equal(statusPrefix({ answer: "Partial" }), " · ");
});

test("F10: the app icon uses the primary tokens", () => {
  const tokens = readFileSync("styles/tokens.css", "utf8");
  const dark = tokens.slice(0, tokens.indexOf("}"));
  const token = (name: string) =>
    dark.match(new RegExp(`--color-${name}: (#[0-9a-f]+);`))![1];
  const icon = readFileSync("app/icon.svg", "utf8");
  const colours = [...icon.matchAll(/(?:fill|stroke)="(#[0-9a-f]+)"/g)].map(
    (m) => m[1],
  );
  assert.deepEqual(colours, [token("primary"), token("on-primary")]);
});

test("F17: /favicon.ico is served by the app icon", async () => {
  const { default: config } = await import("../next.config.mjs");
  assert.deepEqual(await config.rewrites(), [
    { source: "/favicon.ico", destination: "/icon.svg" },
  ]);
});

test("F7: the recording bar has no browser progress styling", () => {
  const notes = readFileSync("components/VoiceNotes.tsx", "utf8");
  assert.doesNotMatch(notes, /<progress/);
  assert.doesNotMatch(notes, /#[0-9a-f]{3,8}\b|rgb\(|-\[#/i);
});

test("F16: a restored failed voice turn drops the upload advice", () => {
  const failed: Turn = {
    id: 3,
    question: "Voice question",
    answer: "",
    next: 0,
    status: "failed",
    error:
      "The voice reply did not arrive. Retry the upload, record again or type your question.",
  };
  remember("a@example.org", [done, failed], { id: "c1", cursor: 2 });
  const kept = recall("a@example.org")!;
  assert.equal(kept.turns[0], done);
  assert.equal(
    kept.turns[1].error,
    "The voice reply did not arrive. Record again or type your question.",
  );
  assert.equal(kept.turns[1].status, "failed");
  forget();
  for (const [shown, restored] of [
    [
      "Voice replies are unavailable. Retry the upload in a minute, or type your question.",
      "Voice replies are unavailable. Try again in a minute, or type your question.",
    ],
    [
      "Recording upload rejected. Retry the upload, record again or type your question.",
      "Recording upload rejected. Record again or type your question.",
    ],
    [
      "No voice reply received. Retry the upload or record again.",
      "No voice reply received. Record again.",
    ],
    [
      "The tutor could not finish this answer. Try again.",
      "The tutor could not finish this answer. Try again.",
    ],
  ])
    assert.equal(restoredError(shown), restored);
});

test("F15: the account toggle uses the link button style", () => {
  const auth = readFileSync("app/auth/Auth.tsx", "utf8");
  assert.match(auth, /className="link"[\s\S]*Use existing account/);
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(css, /button\.link:enabled:hover/);
});

test("F18: the audit voice step fails on the marker every failed turn shows", () => {
  const audit = readFileSync("e2e/audit/flows.audit.ts", "utf8");
  const step = audit.slice(
    audit.indexOf('"voice-reply"'),
    audit.indexOf('"worksheet-form"'),
  );
  const log = readFileSync("components/TutorLog.tsx", "utf8");
  assert.match(log, /\{statusPrefix\(turn\)\}Not finished</);
  assert.match(
    step,
    /answers\.last\(\)\)\.not\.toContainText\(\s*\/Not finished\|/,
  );
  assert.doesNotMatch(step, /\/failed\/i/);
});

test("audit: the steps table matches the walk and its screenshots", () => {
  const audit = readFileSync("e2e/audit/flows.audit.ts", "utf8");
  const walked = [...audit.matchAll(/await step\(page, "([a-z-]+)"/g)].map(
    (m, i) => `${String(i + 1).padStart(2, "0")}-${m[1]}.png`,
  );
  const findings = readFileSync("docs/ui-audit/FINDINGS.md", "utf8");
  const section = findings.slice(
    findings.indexOf("## Steps walked"),
    findings.indexOf("## Defects"),
  );
  const listed = [...section.matchAll(/^\| (\d+)\s+\| `([^`]+)`/gm)].map(
    (m) => {
      assert.equal(m[2].slice(0, 2), m[1].padStart(2, "0"));
      return m[2];
    },
  );
  assert.equal(walked.length, 17);
  assert.deepEqual(listed, walked);
  for (const shot of walked)
    assert.ok(existsSync(`docs/ui-audit/web/${shot}`), shot);
});

test("audit: every finding is fixed with a test or blocked in a named repo", () => {
  const findings = readFileSync("docs/ui-audit/FINDINGS.md", "utf8");
  const defects = findings.slice(findings.indexOf("## Defects"));
  const rows = [...defects.matchAll(/^\| (F\d+)\s+\| ([^|]+?)\s+\|/gm)];
  assert.equal(rows.length, 18);
  const tests =
    readFileSync("tests/findings.test.ts", "utf8") +
    readFileSync("e2e/findings.spec.ts", "utf8");
  for (const [, id, status] of rows) {
    if (status === "Fixed")
      assert.match(tests, new RegExp(`test\\("[^"]*\\b${id}\\b[^"]*"`), id);
    else assert.match(status, /^Blocked \(website_[a-z_]+\)$/, id);
  }
});
