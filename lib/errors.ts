// Friendly text for the backend error envelope {code, message, details, request_id}.
// Codes come from the generated contract types. The backend reuses codes across
// statuses (429 is CONFLICT, a plan gate is 403 UNAUTHORIZED), so the HTTP status
// is checked before the code. Backend `message` text is never shown to users.
import type { components as Rest } from "./api/auth";
import type { components as Frames } from "./api/frames";

export type ErrorCode = Rest["schemas"]["ApiError"]["code"];
export type TutorErrorCode = Extract<
  Frames["schemas"]["Server"],
  { type: "error" }
>["code"];

export type Action =
  | "register"
  | "login"
  | "restore"
  | "delete"
  | "export"
  | "password-export"
  | "evaluation"
  | "pdf"
  | "worksheet"
  | "worksheet-pdf"
  | "transcript-pdf";

const CREDENTIALS =
  "Enter a valid email and a password of 12 to 128 characters.";
const PASSWORD = "Check your email and password.";
export const SIGN_IN = "Your session has ended. Sign in again, then retry.";

const byCode: Record<ErrorCode, string> = {
  BAD_REQUEST: "Some details were not accepted. Check them and try again.",
  UNAUTHORIZED: SIGN_IN,
  CONFLICT: "This request is already in progress. Wait a moment, then retry.",
  NOT_FOUND: "That item no longer exists. Refresh the page and try again.",
  INTERNAL_ERROR: "Something went wrong on our side. Try again in a minute.",
  PAYLOAD_TOO_LARGE: "That is too large to send. Shorten it and try again.",
  UNSUPPORTED_MEDIA_TYPE:
    "That format could not be sent. Refresh the page and try again.",
};

export const ERROR_CODES = Object.keys(byCode) as ErrorCode[];

const byAction: Record<Action, Partial<Record<ErrorCode, string>>> = {
  register: { BAD_REQUEST: CREDENTIALS },
  login: { BAD_REQUEST: CREDENTIALS, UNAUTHORIZED: PASSWORD },
  restore: {
    BAD_REQUEST: CREDENTIALS,
    UNAUTHORIZED: PASSWORD,
    CONFLICT:
      "This account can no longer be restored. Its 30-day window has closed, so register a new account to keep studying.",
  },
  delete: { BAD_REQUEST: "Enter your password.", UNAUTHORIZED: PASSWORD },
  export: { UNAUTHORIZED: "Sign in to export your data." },
  "password-export": {
    BAD_REQUEST: CREDENTIALS,
    UNAUTHORIZED: PASSWORD,
    CONFLICT:
      "This account is active. Sign in and use Export my data in Settings.",
  },
  evaluation: {
    BAD_REQUEST: "This answer could not be graded. Edit it, then select Retry.",
    PAYLOAD_TOO_LARGE:
      "This answer is too long to grade. Shorten it, then select Retry.",
    CONFLICT:
      "This answer is already being graded. Wait a moment, then select Retry.",
  },
  pdf: {
    BAD_REQUEST: "The PDF could not be built from these results.",
    PAYLOAD_TOO_LARGE: "These results are too long for one PDF.",
  },
  worksheet: {
    BAD_REQUEST: "Check your topic and number of questions, then try again.",
    CONFLICT: "A worksheet is already being made. Wait a moment, then retry.",
  },
  "worksheet-pdf": {
    BAD_REQUEST: "The PDF could not be built from this worksheet.",
    PAYLOAD_TOO_LARGE: "This worksheet is too long for one PDF.",
  },
  "transcript-pdf": {
    BAD_REQUEST: "The PDF could not be built from this conversation.",
    PAYLOAD_TOO_LARGE:
      "This conversation is too long for one PDF. Export Markdown instead.",
  },
};

const PASSWORD_LIMIT =
  "Too many password attempts. Wait a few minutes, then try again.";
/** Shown when the grading limit is reached; lib/evaluation re-exports it. */
export const LIMIT_ERROR =
  "The grading limit was reached. Wait a minute, then select Retry.";
const limits: Record<Action, string> = {
  register: "Too many sign-up attempts. Wait a few minutes, then try again.",
  login: PASSWORD_LIMIT,
  restore: PASSWORD_LIMIT,
  delete: PASSWORD_LIMIT,
  export: "Too many export requests. Wait a minute, then try again.",
  "password-export": PASSWORD_LIMIT,
  evaluation: LIMIT_ERROR,
  pdf: "The PDF limit was reached. Wait a minute, then try again.",
  worksheet: "The worksheet limit was reached. Wait a minute, then try again.",
  "worksheet-pdf": "The PDF limit was reached. Wait a minute, then try again.",
  "transcript-pdf": "The PDF limit was reached. Wait a minute, then try again.",
};

/** Shown when the backend cannot be reached or answers with a 502 or 503. */
export const UNAVAILABLE =
  "The study service is busy or offline. Try again in a minute.";
/** Shown when an account export cannot be built or downloaded. */
export const EXPORT_FAILURE =
  "Your data could not be exported. Try again in a minute.";
/** The cause of a failed PDF. Pages follow it with the next step. */
export const PDF_FAILURE = "The PDF could not be made.";

const fallbacks: Record<Action, string> = {
  register: "Your account was not created. Try again.",
  login: PASSWORD,
  restore: "Your account was not restored. Try again.",
  delete: "Your account was not deleted. Try again.",
  export: EXPORT_FAILURE,
  "password-export": EXPORT_FAILURE,
  evaluation: "The grading service did not respond. Select Retry.",
  pdf: PDF_FAILURE,
  worksheet: "Could not create the worksheet. Check your topic and try again.",
  "worksheet-pdf": PDF_FAILURE,
  "transcript-pdf": PDF_FAILURE,
};

function codeOf(error: unknown): ErrorCode | undefined {
  const code =
    error && typeof error === "object" && "code" in error
      ? error.code
      : undefined;
  return ERROR_CODES.find((known) => known === code);
}

/** Friendly message for a failed openapi-fetch result or a bare status. */
export function friendlyError(
  action: Action,
  failure?: { error?: unknown; response?: { status: number } },
) {
  const status = failure?.response?.status ?? 0;
  const code = codeOf(failure?.error);
  if (status === 429) return limits[action];
  if (action === "register" && status === 422)
    return "Confirm you are 18 or older to register.";
  if (status === 403 && code === "UNAUTHORIZED")
    return "Your plan or account does not allow this. Check Settings.";
  if (status === 502 || status === 503) return UNAVAILABLE;
  if (code) return byAction[action][code] ?? byCode[code];
  if (status >= 500) return UNAVAILABLE;
  if (status === 401) return byAction[action].UNAUTHORIZED ?? SIGN_IN;
  return fallbacks[action];
}

export const TUTOR_UNAVAILABLE =
  "The tutor is unavailable. Try again in a minute.";
export const TUTOR_SIGN_IN =
  "Your tutor session has ended. Retry, or sign in again.";

const tutorText: Record<
  TutorErrorCode,
  string | { text: string; voice: string }
> = {
  QUOTA:
    "You have used today’s tutor questions. Ask again tomorrow, or keep practising until then.",
  UNAUTHORIZED: TUTOR_SIGN_IN,
  BAD_REQUEST: {
    text: "Check your question and try again.",
    voice: "Recording upload rejected. Record again or type your question.",
  },
  BUSY: "The tutor is busy. Try again in a minute.",
  CONFLICT: "This tutor session is gone. Retry to start a new conversation.",
  INTERNAL_ERROR: {
    text: TUTOR_UNAVAILABLE,
    voice:
      "Voice replies are unavailable. Try again in a minute, or type your question.",
  },
};

export const TUTOR_ERROR_CODES = Object.keys(tutorText) as TutorErrorCode[];

/** Friendly message for a tutor socket `error` frame. */
export function tutorError(code: unknown, voice: boolean) {
  const known = TUTOR_ERROR_CODES.find((item) => item === code);
  if (!known) return TUTOR_UNAVAILABLE;
  const entry = tutorText[known];
  return typeof entry === "string" ? entry : entry[voice ? "voice" : "text"];
}

/** Carries a friendly message from a server action result to a page catch. */
export class ServiceError extends Error {}

/** The friendly message when `error` came from the backend, else `fallback`. */
export function shownError(error: unknown, fallback: string) {
  return error instanceof ServiceError ? error.message : fallback;
}
