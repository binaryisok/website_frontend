// Keyboard handling for the tutor and worksheet flows. Everything here is
// pure so it is unit tested without a DOM; the components wire it to events.

export type KeyPress = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  /** An input method editor is composing text; its keys are not commands. */
  isComposing?: boolean;
};

/** Reads a React or DOM keyboard event, including IME composition. */
export function keyPress(event: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  nativeEvent?: { isComposing?: boolean };
  isComposing?: boolean;
}): KeyPress {
  return {
    key: event.key,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    altKey: event.altKey,
    shiftKey: event.shiftKey,
    isComposing: event.isComposing ?? event.nativeEvent?.isComposing ?? false,
  };
}

function plain(press: KeyPress) {
  return !(
    press.ctrlKey ||
    press.metaKey ||
    press.altKey ||
    press.shiftKey ||
    press.isComposing
  );
}

/**
 * The question card a key moves to in a worksheet of `count` questions, or
 * null when the key is not a move. Up and Down, Page Up and Page Down step one
 * question without wrapping; Home and End go to the first and last.
 */
export function questionMove(
  press: KeyPress,
  index: number,
  count: number,
): number | null {
  if (count <= 0 || !plain(press)) return null;
  const last = count - 1;
  switch (press.key) {
    case "ArrowDown":
    case "PageDown":
      return Math.min(index + 1, last);
    case "ArrowUp":
    case "PageUp":
      return Math.max(index - 1, 0);
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}

/** Escape in the tutor composer stops an answer that is still being written. */
export function stopsAnswer(press: KeyPress, writing: boolean) {
  return writing && press.key === "Escape" && plain(press);
}

export const QUESTION_KEYS_HINT =
  "Use the Up and Down arrow keys to move between questions, Home and End for the first and last.";

/** Where the worksheet moves focus when a request or export settles. */
export type WorksheetOutcome =
  | "invalid-topic"
  | "invalid-count"
  | "request-failed"
  | "pdf-failed"
  | "retrying"
  | "ready";

export type WorksheetFocus =
  "topic" | "count" | "retry" | "questions" | "download";

/**
 * Each outcome names the control that holds the next step, so focus never
 * stays on a control that disappeared. A failed request returns to the topic,
 * which the error message asks the student to check. Retry PDF disappears
 * while the PDF renders, so focus moves to the questions it keeps on screen.
 */
export function worksheetFocus(outcome: WorksheetOutcome): WorksheetFocus {
  switch (outcome) {
    case "invalid-topic":
    case "request-failed":
      return "topic";
    case "invalid-count":
      return "count";
    case "pdf-failed":
      return "retry";
    case "retrying":
      return "questions";
    case "ready":
      return "download";
  }
}
