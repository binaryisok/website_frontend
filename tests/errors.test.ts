import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import spec from "../contracts/openapi.json";
import server from "../contracts/tutor/server.json";
import {
  ERROR_CODES,
  ServiceError,
  TUTOR_ERROR_CODES,
  friendlyError,
  shownError,
  tutorError,
  type Action,
} from "../lib/errors";
import { GRADING_ERROR, LIMIT_ERROR } from "../lib/evaluation";
import { POST as passwordExport } from "../app/settings/export/route";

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
const envelope = (code: string, message: string) => ({
  code,
  message,
  details: {},
  request_id: randomUUID(),
});

// Every fault(status, code, message) the pinned backend (contracts/revision) raises.
const faults: [number, string, string][] = [
  [400, "BAD_REQUEST", "Invalid request"],
  [400, "BAD_REQUEST", "Invalid text"],
  [400, "BAD_REQUEST", "Script too large"],
  [400, "BAD_REQUEST", "Markup too large"],
  [400, "BAD_REQUEST", "Invalid PCM"],
  [401, "UNAUTHORIZED", "Invalid credentials or session"],
  [403, "UNAUTHORIZED", "Pro required"],
  [404, "NOT_FOUND", "Job not found"],
  [404, "NOT_FOUND", "Route not found"],
  [409, "CONFLICT", "Account cannot be restored"],
  [409, "CONFLICT", "Use the signed-in export"],
  [409, "CONFLICT", "Key already used for a different request"],
  [413, "PAYLOAD_TOO_LARGE", "Payload too large"],
  [415, "UNSUPPORTED_MEDIA_TYPE", "Unsupported media type"],
  [422, "BAD_REQUEST", "18+ attestation and client surface required"],
  [429, "CONFLICT", "Too many password attempts"],
  [429, "CONFLICT", "Job limit reached"],
  [429, "CONFLICT", "Model limit reached"],
  [500, "INTERNAL_ERROR", "Internal server error"],
  [502, "INTERNAL_ERROR", "Voice failed"],
  [503, "INTERNAL_ERROR", "Database not ready"],
];

test("the REST messages cover exactly the contract's ApiError codes", () => {
  assert.deepEqual(
    [...ERROR_CODES].sort(),
    [...spec.components.schemas.ApiError.properties.code.enum].sort(),
  );
});

test("the tutor messages cover exactly the socket error frame codes", () => {
  const frame = server.anyOf.find(
    (branch) => branch.properties.type.const === "error",
  );
  const codes = (
    frame?.properties as { code: { anyOf: { const: string }[] } }
  ).code.anyOf.map((item) => item.const);
  assert.deepEqual([...TUTOR_ERROR_CODES].sort(), codes.sort());
});

test("every documented fault reads as a sentence that ignores backend text", () => {
  for (const action of actions)
    for (const [status, code, message] of faults) {
      const text = friendlyError(action, {
        error: envelope(code, message),
        response: { status },
      });
      assert.match(text, /^[A-Z].*\.$/, `${action} ${status} ${code}`);
      // The backend message never reaches the student.
      const other = friendlyError(action, {
        error: envelope(code, randomUUID()),
        response: { status },
      });
      assert.equal(text, other, `${action} depends on "${message}"`);
    }
});

test("the HTTP status decides when the backend reuses a code", () => {
  const failure = (status: number, code: string) => ({
    error: envelope(code, "x"),
    response: { status },
  });
  assert.equal(
    friendlyError("login", failure(429, "CONFLICT")),
    "Too many password attempts. Wait a few minutes, then try again.",
  );
  assert.equal(
    friendlyError("login", failure(401, "UNAUTHORIZED")),
    "Check your email and password.",
  );
  assert.equal(
    friendlyError("evaluation", failure(429, "CONFLICT")),
    LIMIT_ERROR,
  );
  assert.equal(
    friendlyError("evaluation", failure(409, "CONFLICT")),
    "This answer is already being graded. Wait a moment, then select Retry.",
  );
  assert.equal(
    friendlyError("worksheet", failure(429, "CONFLICT")),
    "The worksheet limit was reached. Wait a minute, then try again.",
  );
  assert.equal(
    friendlyError("register", failure(422, "BAD_REQUEST")),
    "Confirm you are 18 or older to register.",
  );
  assert.equal(
    friendlyError("register", failure(400, "BAD_REQUEST")),
    "Enter a valid email and a password of 12 to 128 characters.",
  );
  assert.equal(
    friendlyError("restore", failure(409, "CONFLICT")),
    "This account can no longer be restored. Its 30-day window has closed, so register a new account to keep studying.",
  );
  assert.equal(
    friendlyError("password-export", failure(409, "CONFLICT")),
    "This account is active. Sign in and use Export my data in Settings.",
  );
  assert.equal(
    friendlyError("pdf", failure(403, "UNAUTHORIZED")),
    "Your plan or account does not allow this. Check Settings.",
  );
  for (const status of [502, 503])
    assert.equal(
      friendlyError("worksheet", failure(status, "INTERNAL_ERROR")),
      "The study service is busy or offline. Try again in a minute.",
    );
  assert.equal(
    friendlyError("export", failure(500, "INTERNAL_ERROR")),
    "Something went wrong on our side. Try again in a minute.",
  );
  assert.equal(
    friendlyError("worksheet", failure(404, "NOT_FOUND")),
    "That item no longer exists. Refresh the page and try again.",
  );
  assert.equal(
    friendlyError("delete", failure(413, "PAYLOAD_TOO_LARGE")),
    "That is too large to send. Shorten it and try again.",
  );
});

test("bodies outside the envelope fall back by status, then by action", () => {
  const proxy = {
    error: "<html>Bad Gateway</html>",
    response: { status: 504 },
  };
  assert.equal(
    friendlyError("login", proxy),
    "The study service is busy or offline. Try again in a minute.",
  );
  assert.equal(
    friendlyError("evaluation", {
      error: envelope("TEAPOT", "Short and stout"),
      response: { status: 418 },
    }),
    GRADING_ERROR,
  );
  assert.equal(
    friendlyError("export", { response: { status: 401 } }),
    "Sign in to export your data.",
  );
  assert.equal(
    friendlyError("register"),
    "Your account was not created. Try again.",
  );
  assert.equal(friendlyError("pdf"), "The PDF could not be made.");
});

test("tutor error frames map to their cause and the turn kind", () => {
  assert.equal(
    tutorError("QUOTA", false),
    "You have used today’s tutor questions. Ask again tomorrow, or keep practising until then.",
  );
  assert.equal(
    tutorError("UNAUTHORIZED", true),
    "Your tutor session has ended. Retry, or sign in again.",
  );
  assert.equal(
    tutorError("BAD_REQUEST", false),
    "Check your question and try again.",
  );
  assert.equal(
    tutorError("BAD_REQUEST", true),
    "Recording upload rejected. Record again or type your question.",
  );
  assert.equal(
    tutorError("INTERNAL_ERROR", false),
    "The tutor is unavailable. Try again in a minute.",
  );
  assert.equal(
    tutorError("INTERNAL_ERROR", true),
    "Voice replies are unavailable. Try again in a minute, or type your question.",
  );
  assert.equal(
    tutorError("BUSY", false),
    "The tutor is busy. Try again in a minute.",
  );
  assert.equal(
    tutorError("CONFLICT", false),
    "This tutor session is gone. Retry to start a new conversation.",
  );
  assert.equal(
    tutorError("NEW_CODE", false),
    "The tutor is unavailable. Try again in a minute.",
  );
});

test("pages show friendly action errors and hide browser text", () => {
  assert.equal(
    shownError(new ServiceError("Friendly."), "Fallback."),
    "Friendly.",
  );
  assert.equal(
    shownError(TypeError("Failed to fetch"), "Fallback."),
    "Fallback.",
  );
  assert.equal(shownError(undefined, "Fallback."), "Fallback.");
});

test("no app or lib module renders a backend error message", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? files(join(dir, entry.name))
        : /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts")
          ? [join(dir, entry.name)]
          : [],
    );
  for (const file of [...files("app"), ...files("lib"), ...files("components")])
    assert.doesNotMatch(
      readFileSync(file, "utf8"),
      // Backend text used as the fallback for a missing message.
      /error\??\.message\s*(\|\||\?\?)\s*["'`][^"'`]/,
      file,
    );
});

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

test("password export returns friendly text with the backend status", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(envelope("CONFLICT", "Use the signed-in export"), {
      status: 409,
    }),
  );
  const response = await passwordExport(
    new Request("http://web.test/settings/export", {
      method: "POST",
      body: form({ email: "a@example.org", password: "x".repeat(12) }),
    }),
  );
  assert.equal(response.status, 409);
  assert.equal(
    await response.text(),
    "This account is active. Sign in and use Export my data in Settings.",
  );
});
