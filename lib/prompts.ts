// Client-safe practice prompts for the tutor. The question bank in
// lib/questions.ts builds them on the server, so its choices and solutions
// stay out of the tutor's JavaScript.

/** A practice question the tutor offers, without its choices or solution. */
export type TutorPrompt = { subject: string; name: string; prompt: string };

/** The prompt, with its subject, that matches a question the user sent. */
export function subjectFor(prompts: TutorPrompt[], question?: string) {
  return prompts.find((p) => p.prompt === question);
}
