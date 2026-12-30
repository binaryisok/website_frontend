// Reduced-motion helpers. The CSS side lives in app/globals.css; see
// design-system/design-system.md#motion for the rules.

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// While an answer streams with reduced motion on, show it one sentence at a
// time: the text up to the last sentence end (., ! or ? followed by a space,
// optionally after closing quotes or brackets) or line break. A decimal such
// as 3.5 does not end a sentence because no space follows the point.
export function revealedSentences(text: string): string {
  const end = /^[\s\S]*(?:[.!?][)\]"'”’]*(?=\s)|\n)/.exec(text);
  return end ? end[0] : "";
}
