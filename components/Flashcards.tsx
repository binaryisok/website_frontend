"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { loadResults } from "../lib/history";
import {
  answer,
  cards as allCards,
  dueCards,
  grade,
  grades,
  intervalLabel,
  intervalWords,
  loadSchedule,
  nextDue,
  nextInterval,
  restore,
  saveSchedule,
  start,
  tally,
  undo,
  type Card,
  type Grade,
  type Schedule,
  type Session,
} from "../lib/flashcards";
import { plural } from "../lib/review";
import { Illustration } from "./EmptyState";

// Subject dots on the deck chip, as on the review home's deck chips.
const dot: Record<string, string> = {
  physics: "bg-primary",
  chemistry: "bg-secondary",
  mathematics: "bg-warning",
};
// Grade colours: srs.again, srs.hard, srs.good and srs.easy equal these
// semantic tokens in both themes (docs/design-system-usage.md).
const tone: Record<Grade, string> = {
  again: "text-error",
  hard: "text-warning",
  good: "good",
  easy: "text-success",
};

type State = {
  cards: Record<string, Card>;
  schedule: Schedule;
  session: Session;
  later?: number;
  // When the page last loaded or graded, for the "next card due" wait.
  now: number;
};

function Close() {
  return (
    <Link
      href="/review"
      aria-label="End review"
      className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full text-text-2 hover:bg-surface-2"
    >
      <svg
        aria-hidden
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </Link>
  );
}

function Book() {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" />
    </svg>
  );
}

function Back() {
  return (
    <Link
      href="/review"
      className="block rounded-md bg-primary p-4 text-center text-label text-on-primary"
    >
      Back to review
    </Link>
  );
}

function Message({
  title,
  text,
  done,
}: {
  title: string;
  text: string;
  done?: boolean;
}) {
  return (
    <section
      aria-labelledby="flashcards-message"
      className="panel enter my-auto flex flex-col gap-4"
    >
      <Illustration name={done ? "review-done" : "review-empty"} />
      <h2 id="flashcards-message" className="m-0 text-headline text-text">
        {title}
      </h2>
      <p className="text-body-sm text-text-2">{text}</p>
      <Back />
    </section>
  );
}

const comeback = (at: number | undefined, now: number) =>
  at === undefined
    ? ""
    : " Next card due in " + intervalWords(Math.max(at - now, 0)) + ".";

export default function Flashcards() {
  const [state, setState] = useState<State>();
  const [error, setError] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      const results = loadResults(localStorage);
      const schedule = loadSchedule(localStorage);
      const now = Date.now();
      const due = dueCards(results, schedule, now);
      setState({
        cards: Object.fromEntries(allCards(results).map((c) => [c.id, c])),
        schedule,
        session: start(due),
        later: nextDue(allCards(results), schedule),
        now,
      });
    } catch {
      setError(true);
    }
  }, []);

  const current = state && state.cards[state.session.queue[0]];

  function save(schedule: Schedule) {
    let saved = false;
    try {
      saved = saveSchedule(localStorage, schedule);
    } catch {
      saved = false;
    }
    setUnsaved(!saved);
  }

  function choose(choice: Grade) {
    if (!state || !current || !flipped) return;
    const now = Date.now();
    const schedule = grade(state.schedule, current.id, choice, now);
    save(schedule);
    setState({
      ...state,
      schedule,
      session: answer(state.session, choice, state.schedule[current.id]),
      later: nextDue(Object.values(state.cards), schedule),
      now,
    });
    setFlipped(false);
  }

  function back() {
    const last = state?.session.log.at(-1);
    if (!state || !last) return;
    const schedule = restore(state.schedule, last.id, last.before);
    save(schedule);
    setState({
      ...state,
      schedule,
      session: undo(state.session),
      later: nextDue(Object.values(state.cards), schedule),
    });
    setFlipped(true);
  }

  // Keys from the reference: Space shows the answer, 1 to 4 grade it. Keys
  // typed into a field, or pressed on a focused control, keep their meaning.
  const keys = useRef<(event: KeyboardEvent) => void>(undefined);
  useEffect(() => {
    keys.current = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat)
        return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable], dialog"))
        return;
      if (event.key === " ") {
        if (target?.closest("button, a") || flipped || !current) return;
        event.preventDefault();
        setFlipped(true);
        return;
      }
      const match = grades.find((g) => g.key === event.key);
      if (match && flipped) {
        event.preventDefault();
        choose(match.grade);
      }
    };
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => keys.current?.(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  // Keep focus on the card when the control that had it goes away.
  const position = state ? state.session.log.length : 0;
  useEffect(() => {
    if (position || flipped) card.current?.focus({ preventScroll: true });
  }, [position, flipped]);

  const session = state?.session;
  const done = session?.done.length ?? 0;
  const total = session?.total ?? 0;
  const again = session ? tally(session).again : 0;

  return (
    <main className="study flashcards mx-auto my-0 flex min-h-[calc(100dvh-theme(spacing.8))] max-w-xl flex-col gap-4 pb-32 md:max-w-3xl">
      <h1 className="sr-only">Review session</h1>
      <header className="flex items-center gap-4">
        <Close />
        {session && total > 0 && (
          <>
            <div
              role="progressbar"
              aria-label="Review progress"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
              aria-valuetext={done + " of " + total + " cards done"}
              className="h-2 flex-1 rounded-full bg-surface-3"
            >
              <div
                className="h-full rounded-full bg-secondary"
                style={{ width: (done / total) * 100 + "%" }}
              />
            </div>
            <span aria-hidden className="text-label text-text">
              {done} / {total}
            </span>
          </>
        )}
      </header>
      {unsaved && (
        <p role="alert" className="text-body-sm">
          Grade not saved. Browser storage is unavailable, so the card comes
          back next session.
        </p>
      )}
      {error ? (
        <>
          <p role="alert" className="text-body-sm">
            Browser storage unavailable. Practice is still available.
          </p>
          <Back />
        </>
      ) : !state || !session ? (
        <div aria-busy="true" className="skeleton my-auto h-80" />
      ) : !total ? (
        <Message
          title="Nothing due right now"
          text={
            comeback(state.later, state.now).trim() ||
            "Questions you miss in a practice set come back here as cards."
          }
        />
      ) : !current ? (
        <Message
          done
          title="Session complete"
          text={
            plural(total, "card") +
            " reviewed" +
            (again ? ", " + again + " marked Again" : "") +
            "." +
            comeback(state.later, state.now)
          }
        />
      ) : (
        <>
          <p className="chip w-fit max-w-full text-text">
            <span
              aria-hidden
              className={"size-2 shrink-0 rounded-full " + dot[current.deck]}
            />
            <span className="truncate">
              {current.subject} · {current.topic}
            </span>
          </p>
          <article
            ref={card}
            tabIndex={-1}
            key={current.id + (flipped ? ".back" : ".front")}
            aria-label={"Card " + (done + 1) + " of " + total}
            className="flashcard my-auto flex flex-col gap-4 rounded-lg border border-border-strong bg-surface p-5 outline-none"
          >
            <div className="flex flex-col gap-2">
              <h2 className="m-0 text-label text-text-2">Prompt</h2>
              <p className="text-reading text-text-2">{current.prompt}</p>
            </div>
            {flipped && (
              <div className="flex flex-col gap-4 border-t border-border-strong pt-5">
                <h2 className="m-0 text-label text-secondary">Answer</h2>
                <p className="text-headline text-text">{current.answer}</p>
                <p className="rounded-md border border-border-strong p-4 text-reading text-text">
                  {current.solution}
                </p>
                <Link
                  href={"/practice/" + current.deck}
                  className="flex items-center gap-2 text-body-sm text-primary no-underline hover:underline"
                >
                  <Book />
                  Source: practice set {current.topic}
                </Link>
              </div>
            )}
          </article>
          <footer className="grades fixed inset-x-0 bottom-0 z-10 bg-bg">
            <div className="row mx-auto flex max-w-xl gap-3 px-4 py-4 md:max-w-3xl">
              {flipped ? (
                grades.map(({ grade: g, label, key }) => {
                  const next = nextInterval(state.schedule[current.id], g);
                  return (
                    <button
                      key={g}
                      type="button"
                      className={tone[g]}
                      aria-keyshortcuts={key}
                      aria-label={label + ", next in " + intervalWords(next)}
                      onClick={() => choose(g)}
                    >
                      {label}
                      <span>{intervalLabel(next)}</span>
                    </button>
                  );
                })
              ) : (
                <button
                  className="show"
                  aria-keyshortcuts="Space"
                  onClick={() => setFlipped(true)}
                >
                  Show answer
                </button>
              )}
            </div>
            {session.log.length > 0 && (
              <div className="mx-auto max-w-xl px-4 pb-3 text-center md:max-w-3xl">
                <button type="button" className="link" onClick={back}>
                  Undo last grade
                </button>
              </div>
            )}
          </footer>
        </>
      )}
    </main>
  );
}
