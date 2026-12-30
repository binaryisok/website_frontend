import type { Turn } from "./state";
import { forgetQueue } from "./outbox";

export type Conversation = { id: string; cursor: number };
type Saved = { email: string; turns: Turn[]; conversation: Conversation };

// The tutor conversation kept in page memory, so leaving the tutor for
// another page of the app and coming back keeps it. It is never written to
// browser storage, so a reload or a new tab starts a new conversation.
let saved: Saved | null = null;

export function remember(
  email: string,
  turns: Turn[],
  conversation: Conversation,
) {
  saved = turns.length
    ? { email, turns, conversation: { ...conversation } }
    : null;
}

// Upload advice in failed voice turns, and the advice that still applies once
// the recording is gone. Only the turns are kept, not the recording, so a
// restored turn has no Retry upload button.
const uploadAdvice: [string, string][] = [
  [
    "Retry the upload, record again or type your question.",
    "Record again or type your question.",
  ],
  [
    "Retry the upload in a minute, or type your question.",
    "Try again in a minute, or type your question.",
  ],
  ["Retry the upload or record again.", "Record again."],
];

export function restoredError(message: string) {
  return uploadAdvice.reduce(
    (text, [advice, kept]) => text.replace(advice, kept),
    message,
  );
}

// The saved conversation for `email`. An answer that was still being written
// when the tutor closed was cancelled with it, so it comes back as stopped
// and the next question starts a new backend conversation.
export function recall(email: string): Omit<Saved, "email"> | null {
  if (!saved || saved.email !== email) return null;
  const turns = saved.turns.map((turn) =>
    turn.status === "failed" && turn.error
      ? { ...turn, error: restoredError(turn.error) }
      : turn,
  );
  const last = turns.at(-1)!;
  if (last.status !== "writing")
    return { turns, conversation: { ...saved.conversation } };
  return {
    turns: [
      ...turns.slice(0, -1),
      { ...last, status: "stopped", sending: undefined },
    ],
    conversation: { id: "", cursor: 0 },
  };
}

// Signing out also drops any questions queued while offline.
export function forget() {
  saved = null;
  forgetQueue();
}
