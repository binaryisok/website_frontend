import type { Turn } from "./state";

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

// The saved conversation for `email`. An answer that was still being written
// when the tutor closed was cancelled with it, so it comes back as stopped
// and the next question starts a new backend conversation.
export function recall(email: string): Omit<Saved, "email"> | null {
  if (!saved || saved.email !== email) return null;
  const last = saved.turns.at(-1)!;
  if (last.status !== "writing")
    return { turns: saved.turns, conversation: { ...saved.conversation } };
  return {
    turns: [...saved.turns.slice(0, -1), { ...last, status: "stopped" }],
    conversation: { id: "", cursor: 0 },
  };
}

export function forget() {
  saved = null;
}
