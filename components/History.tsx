"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sets } from "../lib/questions";
import { clearResults, loadResults } from "../lib/history";
import { deckStatus, decks, plural, summary, type Deck } from "../lib/review";
import {
  clearSchedule,
  intervalWords,
  loadSchedule,
  nextDue,
  cards,
  type Schedule,
} from "../lib/flashcards";
import Practice from "./Practice";
import { StudyNav } from "./StudyNav";
import { Illustration } from "./EmptyState";

const tint: Record<string, string> = {
  physics: "text-primary",
  chemistry: "text-secondary",
  mathematics: "text-warning",
};

function Chevron() {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-text-2"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

function DeckRow({ deck, onReview }: { deck: Deck; onReview: () => void }) {
  const body = (
    <>
      <span className="flex min-w-0 flex-col gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className={"chip " + tint[deck.id]}>{sets[deck.id].name}</span>
          {deck.due > 0 && (
            <span className="text-label text-text">{deck.due} due</span>
          )}
        </span>
        <span className="truncate text-title-sm text-text">{deck.title}</span>
        <span className="text-body-sm text-text-2">{deckStatus(deck)}</span>
      </span>
      <Chevron />
    </>
  );
  return (
    <li>
      {deck.due + deck.later > 0 ? (
        <button
          type="button"
          className="deck"
          aria-label={"Review " + deck.title + ", " + deckStatus(deck)}
          onClick={onReview}
        >
          {body}
        </button>
      ) : (
        <Link
          className="deck"
          href={"/practice/" + deck.id}
          aria-label={"Practise " + deck.title + ", " + deckStatus(deck)}
        >
          {body}
        </Link>
      )}
    </li>
  );
}

export default function History() {
  const router = useRouter();
  const [results, setResults] = useState<Record<string, number[]>>();
  const [schedule, setSchedule] = useState<Schedule>({});
  const [now, setNow] = useState(0);
  const [error, setError] = useState(false);
  const [active, setActive] = useState<string>();
  function refresh() {
    try {
      setResults(loadResults(localStorage));
      setSchedule(loadSchedule(localStorage));
      setNow(Date.now());
      setError(false);
    } catch {
      setError(true);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  function reset() {
    if (!confirm("Delete all practice results on this browser?")) return;
    try {
      clearResults();
      clearSchedule(localStorage);
      refresh();
    } catch {
      setError(true);
    }
  }
  if (active && results)
    return (
      <Practice
        subject={active}
        previous={results[active]}
        onReturn={() => {
          refresh();
          setActive(undefined);
        }}
      />
    );
  const list = decks(results ?? {}, schedule, now);
  const total = summary(list);
  const comeback = total.later
    ? nextDue(cards(results ?? {}), schedule)
    : undefined;
  return (
    <main className="study review mx-auto my-0 max-w-xl space-y-4 pb-24 md:max-w-3xl">
      <header className="sticky top-0 z-10 -mx-4 bg-bg px-4 py-3">
        <h1 className="m-0 text-title-lg text-text">Review</h1>
      </header>
      {error ? (
        <p role="alert" className="text-body-sm">
          Browser storage unavailable. Practice is still available.
        </p>
      ) : !results ? (
        <div aria-busy="true" className="panel h-40 bg-surface-2" />
      ) : (
        <>
          <section
            aria-labelledby="review-due"
            className="panel flex flex-col gap-4"
          >
            {total.due > 0 ? (
              <>
                <h2 id="review-due" className="m-0 text-headline text-text">
                  {plural(total.due, "question")} due · ~{total.minutes} min
                </h2>
                <button
                  className="w-full"
                  onClick={() => router.push("/review/session")}
                >
                  Start review
                </button>
              </>
            ) : (
              <>
                <Illustration
                  name={total.answered ? "review-done" : "review-empty"}
                />
                <h2 id="review-due" className="m-0 text-headline text-text">
                  {total.answered ? "All caught up" : "Nothing to review yet"}
                </h2>
                <p className="text-body-sm text-text-2">
                  {comeback !== undefined
                    ? "Next card due in " +
                      intervalWords(Math.max(comeback - now, 0)) +
                      "."
                    : total.answered
                      ? "Every answered question is correct. Practise a new set to add more."
                      : "Complete a set to see your missed questions here."}
                </p>
              </>
            )}
            <p className="text-center text-body-sm text-text-2">
              {total.fresh
                ? plural(total.fresh, "new question") +
                  " left in sets you have not started"
                : "Every set attempted"}
            </p>
          </section>
          {total.accuracy !== undefined && (
            <section
              aria-labelledby="review-accuracy"
              className="panel flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="review-accuracy"
                  className="m-0 text-title-sm text-text"
                >
                  Latest accuracy{" "}
                  <span className="text-secondary">{total.accuracy}%</span>
                </h2>
                <span className="text-label-sm text-text-2">
                  {total.correct} of {total.answered} correct
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Latest accuracy"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={total.accuracy}
                className="h-2 rounded-full bg-surface-3"
              >
                <div
                  className="h-full rounded-full bg-secondary"
                  style={{ width: total.accuracy + "%" }}
                />
              </div>
            </section>
          )}
        </>
      )}
      {(error || results) && (
        <section aria-labelledby="review-decks" className="space-y-3">
          <h2 id="review-decks" className="m-0 px-1 text-title text-text">
            Decks
          </h2>
          <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
            {list.map((deck) => (
              <DeckRow
                key={deck.id}
                deck={deck}
                onReview={() => setActive(deck.id)}
              />
            ))}
          </ul>
        </section>
      )}
      <p className="text-body-sm text-text-2">
        Only your latest completed set per subject is kept in this browser.
        Anyone using this profile can see it. Clearing site data removes it.
      </p>
      {results && total.answered > 0 && (
        <button type="button" onClick={reset}>
          Clear results
        </button>
      )}
      <StudyNav active="Review" wide />
    </main>
  );
}
