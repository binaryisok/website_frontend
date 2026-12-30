# Empty and error copy

The design system asks screens to stay calm under pressure ([principle 4](../design-system/design-system.md#principles)), and [the screen inventory](../design-system/screens.md) asks every data screen for an empty state and an error with a retry. These rules turn that into wording. `tests/copy.test.ts` checks them against every message the error helpers can return and against the string literals in `app/`, `components/` and `lib/`.

## Errors

- Say what happened in plain words, then give one next step the student can take: Try again, Retry, Sign in, Record again, Type your question, Check, Shorten, Wait. When nothing can be retried, say what still works ("The reply text is shown above").
- Name the thing: "The tutor is busy", "Your account was not deleted". Do not write "Service unavailable" or "Something failed" on its own.
- Give a concrete wait: "Try again in a minute", not "later" or "shortly".
- Write full sentences in sentence case that end with a full stop. Use "the tutor", "your answer" and "you"; never blame the student.
- Do not apologise, plead or alarm. Avoid "Please", "Sorry", "Oops", "Unable to", "Invalid", "Error:" and exclamation marks.
- Never show backend `message` text or browser exception text. `lib/errors.ts` maps codes and statuses to friendly text.

## Empty states

- The title is a short phrase with no full stop: "No bookmarks yet", "All caught up", "Ask your first question".
- The message says why the space is empty or what will appear, then what to do next: "Complete a set to see your missed questions here."
- A search with no results repeats the query and suggests a broader one.
- For a feature the backend does not serve yet, say so plainly: "Notes are not available yet."

## Shared text

| Situation                                  | Constant in `lib/errors.ts` |
| ------------------------------------------ | --------------------------- |
| Backend unreachable, 502 or 503            | `UNAVAILABLE`               |
| Session ended                              | `SIGN_IN`                   |
| Tutor unreachable or an unknown tutor code | `TUTOR_UNAVAILABLE`         |
| Tutor session ended                        | `TUTOR_SIGN_IN`             |
| Account export failed                      | `EXPORT_FAILURE`            |
| PDF failed, before the page's next step    | `PDF_FAILURE`               |
