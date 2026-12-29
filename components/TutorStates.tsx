// Empty and error states of the tutor, laid out as the message cards of the
// Stitch screen 02-tutor-chat (J2-02): surface cards with a 1px strong border
// and radius md, error text on the error container tint, and a glyph beside
// each error so colour is never the only signal.

export const EMPTY_TITLE = "Ask your first question";
export const EMPTY_MESSAGE =
  "No questions yet. Ask a JEE question or try a practice prompt. Check the tutor’s reasoning. The conversation stays while you open other study pages. Reloading or signing out starts a new one.";
export const SESSION_FAILURE = "Study service unavailable.";
export const SESSION_HELP =
  "The tutor could not check your sign-in. Try again, or sign in again if it keeps failing.";

function ErrorGlyph() {
  return (
    <span
      aria-hidden="true"
      data-glyph="error"
      className="grid size-6 shrink-0 place-items-center rounded-full bg-error text-label-sm text-on-error"
    >
      !
    </span>
  );
}

export function TutorEmpty() {
  return (
    <section
      data-state="empty"
      aria-labelledby="tutor-empty-title"
      className="panel my-4 space-y-2"
    >
      <h2 id="tutor-empty-title" className="m-0 text-title-sm text-text">
        {EMPTY_TITLE}
      </h2>
      <p className="m-0 text-body-sm text-text-2">{EMPTY_MESSAGE}</p>
    </section>
  );
}

// The error line inside a failed answer card.
export function TurnError({ message }: { message: string }) {
  return (
    <span
      data-state="turn-error"
      className="mt-2 flex items-start gap-2 rounded-sm bg-error-container p-3 text-body-sm text-error"
    >
      <ErrorGlyph />
      <span>{message}</span>
    </span>
  );
}

// Shown in place of the conversation when the session check fails.
export function SessionFailure({ retry }: { retry: () => void }) {
  return (
    <section data-state="session-error" className="panel my-4 space-y-3">
      <div className="flex items-start gap-3">
        <ErrorGlyph />
        <div className="space-y-1">
          <p role="alert" className="m-0 text-title-sm text-error">
            {SESSION_FAILURE}
          </p>
          <p className="m-0 text-body-sm text-text-2">{SESSION_HELP}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {/* No type attribute: the base styles make it the primary button. */}
        <button className="rounded-full" onClick={retry}>
          Try again
        </button>
        {/* A plain link: a full load starts the sign-in page from a clean
            client state, like the route error boundary. */}
        <a className="text-label underline" href="/auth">
          Return to sign in
        </a>
      </div>
    </section>
  );
}
