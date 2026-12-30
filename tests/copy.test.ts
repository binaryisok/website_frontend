import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  ERROR_CODES,
  EXPORT_FAILURE,
  PDF_FAILURE,
  SIGN_IN,
  TUTOR_ERROR_CODES,
  TUTOR_SIGN_IN,
  TUTOR_UNAVAILABLE,
  UNAVAILABLE,
  friendlyError,
  tutorError,
  type Action,
} from "../lib/errors";
import { failure, routes, type Route } from "../lib/routes";
import {
  NO_SPEECH_MESSAGE,
  microphoneProblem,
  synthesisProblem,
  voiceOutcome,
} from "../lib/socket/voice";
import { restoredError } from "../lib/socket/memory";
import { CREDENTIAL_MESSAGES } from "../lib/credentials";
import { ONBOARDING_MESSAGES } from "../lib/onboarding";
import { GRADING_ERROR, LIMIT_ERROR } from "../lib/evaluation";
import {
  EMPTY_MESSAGE,
  EMPTY_TITLE,
  SESSION_FAILURE,
  SESSION_HELP,
} from "../components/TutorStates";

// The rules in docs/copy.md, applied to every empty and error message.

const BANNED =
  /\b(please|sorry|oops|unable to|invalid|error:)|!|\b(later|shortly)\b/i;
const NEXT_STEP =
  /\b(try again|retry|sign in|record again|record voice|type your question|type the|check|shorten|wait|reload|edit|enter|choose|select|allow|connect|close other|confirm|ask again|keep (waiting|practising)|read the (reply|text)|is shown above|go back|use export|practise|complete a set|clear it|register a new|will appear here)\b/i;

function sentence(text: string) {
  assert.match(text, /^[A-Z“]/, "starts with a capital: " + text);
  assert.match(text, /[.…]$/, "ends with a full stop: " + text);
  assert.doesNotMatch(text, /\s{2,}/, "single spaces: " + text);
  assert.doesNotMatch(text, BANNED, "calm wording: " + text);
}
function error(text: string) {
  sentence(text);
  assert.match(text, NEXT_STEP, "names a next step: " + text);
}
function title(text: string) {
  assert.match(text, /^[A-Z]/, "starts with a capital: " + text);
  assert.doesNotMatch(text, /[.!?]$/, "a title has no full stop: " + text);
  assert.doesNotMatch(text, BANNED, "calm wording: " + text);
}

const actions: Action[] = [
  "register",
  "login",
  "restore",
  "delete",
  "export",
  "password-export",
  "evaluation",
  "pdf",
  "worksheet",
  "worksheet-pdf",
  "transcript-pdf",
];
// PDF messages state the cause; the page adds the next step after them.
const causeOnly = new Set<Action>(["pdf", "worksheet-pdf", "transcript-pdf"]);
const statuses = [0, 400, 401, 403, 404, 409, 413, 415, 422, 429, 500, 502];

test("every backend error message names its cause and a next step", () => {
  const seen = new Set<string>();
  for (const action of actions)
    for (const status of statuses)
      for (const code of [undefined, ...ERROR_CODES]) {
        const text = friendlyError(action, {
          error: code ? { code, message: "backend text" } : undefined,
          response: { status },
        });
        assert.doesNotMatch(text, /backend text/);
        if (causeOnly.has(action) && !/wait|again/i.test(text)) sentence(text);
        else error(text);
        seen.add(text);
      }
  assert.ok(seen.has(UNAVAILABLE));
  assert.ok(seen.has(SIGN_IN));
  assert.ok(seen.has(EXPORT_FAILURE));
  assert.ok(seen.has(PDF_FAILURE));
});

test("every tutor error frame names a next step in text and voice", () => {
  for (const code of [...TUTOR_ERROR_CODES, "NEW_CODE"])
    for (const voice of [false, true]) error(tutorError(code, voice));
  assert.equal(tutorError("NEW_CODE", false), TUTOR_UNAVAILABLE);
  assert.equal(tutorError("UNAUTHORIZED", false), TUTOR_SIGN_IN);
  assert.equal(
    tutorError("BUSY", false),
    "The tutor is busy. Try again in a minute.",
  );
  assert.equal(
    tutorError("QUOTA", false),
    "You have used today’s tutor questions. Ask again tomorrow, or keep practising until then.",
  );
});

test("route errors have a title and a message with a next step", () => {
  const chunk = Object.assign(Error("Loading chunk 4 failed"), {
    name: "ChunkLoadError",
  });
  for (const route of Object.keys(routes) as Route[])
    for (const [cause, online] of [
      [Error("x"), true],
      [chunk, true],
      [Error("x"), false],
    ] as const) {
      const shown = failure(route, cause, online);
      title(shown.title);
      error(shown.message);
    }
});

test("voice and form messages follow the same rules", () => {
  for (const name of [
    "NotAllowedError",
    "NotFoundError",
    "NotReadableError",
    "Other",
  ])
    error(microphoneProblem({ name }));
  error(NO_SPEECH_MESSAGE);
  for (const available of [true, false])
    error(synthesisProblem(available).notice);
  for (const synthesis of [true, false])
    for (const answer of ["", "Reply."]) {
      const outcome = voiceOutcome({
        answer,
        transcript: true,
        recorded: true,
        played: false,
        muted: false,
        readAloud: false,
        synthesis,
      });
      if ("message" in outcome) error(outcome.message);
    }
  for (const text of Object.values(CREDENTIAL_MESSAGES)) error(text);
  for (const text of Object.values(ONBOARDING_MESSAGES)) error(text);
  error(LIMIT_ERROR);
  error(GRADING_ERROR);
});

test("restored voice errors keep a next step that still applies", () => {
  for (const message of [
    "The voice reply did not arrive. Retry the upload, record again or type your question.",
    "Voice replies are unavailable. Retry the upload in a minute, or type your question.",
    "Recording upload rejected. Retry the upload, record again or type your question.",
  ]) {
    const kept = restoredError(message);
    error(kept);
    assert.doesNotMatch(kept, /Retry the upload/, kept);
  }
});

test("empty states have a short title and a message with what comes next", () => {
  title(EMPTY_TITLE);
  error(EMPTY_MESSAGE);
  title(SESSION_FAILURE);
  error(SESSION_HELP);
  const pairs: [string, string][] = [];
  for (const file of ["components/Library.tsx", "components/Learn.tsx"]) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(
      /title[=:]\s*"([^"]+)",?\s*message[=:]\s*\{?\s*"([^"]+)"(?:\s*\+[^}]*?"([^"]+)")?/g,
    ))
      pairs.push([match[1], match[3] ? "No match" + match[3] : match[2]]);
  }
  const history = readFileSync("components/History.tsx", "utf8");
  for (const text of ["All caught up", "Nothing to review yet"]) {
    assert.ok(history.includes(`"${text}"`), text);
    title(text);
  }
  for (const text of [
    "Every answered question is correct. Practise a new set to add more.",
    "Complete a set to see your missed questions here.",
  ]) {
    assert.ok(history.includes(text), text);
    error(text);
  }
  assert.deepEqual(
    pairs.map(([t]) => t),
    [
      "No bookmarks yet",
      "No notes yet",
      "No matching collections",
      "No sections yet",
    ],
  );
  for (const [t, message] of pairs) {
    title(t);
    error(message);
  }
});

// Sentence-like string literals and JSX text in shipped code, without the
// generated client and the bundled study content.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return path === join("lib", "api") ? [] : files(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}
const content = new Set(["lib/questions.ts", "lib/lessons.ts"]);

test("no shipped copy apologises, pleads or puts off the next step", () => {
  const offenders: string[] = [];
  for (const file of ["app", "components", "lib"].flatMap(files)) {
    if (content.has(file)) continue;
    const source = readFileSync(file, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|\s)\/\/.*$/gm, "$1");
    const texts = [
      ...[...source.matchAll(/"([^"\n]{12,})"|`([^`\n]{12,})`/g)].map(
        (m) => m[1] ?? m[2],
      ),
      ...[...source.matchAll(/>([^<>{}]{12,})</g)].map((m) =>
        m[1].replace(/\s+/g, " ").trim(),
      ),
    ];
    for (const text of texts)
      if (/^[A-Z].* .*[.…]$/.test(text) && BANNED.test(text))
        offenders.push(file + ": " + text);
  }
  assert.deepEqual(offenders, []);
});
