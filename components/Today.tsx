"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { loadResults } from "../lib/history";
import { loadSchedule, type Schedule } from "../lib/flashcards";
import { savedSection } from "../lib/lessons";
import { dueLabel, greeting, lesson, today, type Ring } from "../lib/today";
import { EmptyState } from "./EmptyState";
import { StudyNav } from "./StudyNav";

// Ring colours follow the Stitch reference: blue, teal and amber.
const tint: Record<string, string> = {
  physics: "text-primary",
  chemistry: "text-secondary",
  mathematics: "text-warning",
};

function Cap() {
  return (
    <svg
      aria-hidden
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-primary"
    >
      <path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v5" />
    </svg>
  );
}

function MasteryRing({ ring }: { ring: Ring }) {
  return (
    <div className="text-center text-label-sm text-text-2">
      <div className="relative mx-auto mb-2 grid size-16 place-items-center text-label text-text">
        <svg
          aria-hidden
          className={"absolute inset-0 -rotate-90 " + tint[ring.id]}
          viewBox="0 0 64 64"
          fill="none"
          strokeWidth="5"
        >
          <circle
            cx="32"
            cy="32"
            r="29"
            stroke="currentColor"
            className="text-surface-3"
          />
          {/* A round cap on an empty arc would still paint a dot. */}
          {ring.percent ? (
            <circle
              cx="32"
              cy="32"
              r="29"
              stroke="currentColor"
              pathLength="100"
              strokeDasharray={ring.percent + " 100"}
              strokeLinecap="round"
            />
          ) : null}
        </svg>
        {ring.percent === undefined ? "—" : ring.percent + "%"}
      </div>
      {ring.name}
    </div>
  );
}

export default function Today() {
  const [results, setResults] = useState<Record<string, number[]>>({});
  const [section, setSection] = useState<number>();
  const [schedule, setSchedule] = useState<Schedule>({});
  const [now, setNow] = useState(0);
  const [hour, setHour] = useState<number>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const date = new Date();
    setHour(date.getHours());
    setNow(date.getTime());
    try {
      setResults(loadResults(localStorage));
      setSection(savedSection(localStorage, lesson));
      setSchedule(loadSchedule(localStorage));
    } catch {
      /* Practice remains available without storage. */
    }
    setReady(true);
  }, []);
  const view = today(results, section, schedule, now);
  const learning = view.continueLearning;
  return (
    <main className="study today mx-auto my-0 max-w-xl space-y-4 pb-24 md:max-w-3xl lg:max-w-5xl">
      <header className="flex items-center gap-3">
        <Cap />
        <h1 className="m-0 text-title-lg text-text">Today</h1>
      </header>
      <div className="space-y-3 pb-2 pt-4">
        <h2 className="m-0 text-headline text-text">{greeting(hour)}</h2>
        <span className="chip text-text">
          <span aria-hidden className="text-secondary">
            ●
          </span>
          JEE Main
        </span>
      </div>
      {!ready ? (
        <div aria-busy="true" className="min-h-96" />
      ) : view.firstDay ? (
        <EmptyState
          illustration="lesson"
          title="Build your plan"
          message="Read a lesson or try a practice set. Your plan, reviews and subject mastery then appear here."
        >
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/learn"
              className="rounded-md bg-primary px-5 py-3 text-label text-on-primary"
            >
              Start {lesson.title}
            </Link>
            <Link
              href={view.plan[1].href}
              className="rounded-md border border-border-strong px-5 py-3 text-label text-text"
            >
              Practise a set
            </Link>
          </div>
          <Link className="text-label" href="/pyq">
            PYQ practice
          </Link>
        </EmptyState>
      ) : (
        // From 1024 px the cards sharing a grid row stretch to the same height,
        // so both columns keep the 16 px gap and their edges line up.
        <div className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          <Link
            className="panel space-y-3 lg:col-start-1 lg:row-start-1"
            href={learning.href}
            aria-label={
              "Continue learning: " +
              learning.title +
              ", " +
              learning.percent +
              "% read"
            }
          >
            <span className="flex items-center justify-between text-body-sm text-text-2">
              Continue learning
              <span className="chip border-0 bg-primary-container text-on-primary-container">
                {learning.subject}
              </span>
            </span>
            <span className="block text-title text-text">{learning.title}</span>
            <span className="flex justify-between text-label-sm text-text-2">
              Chapter progress
              <span className="text-primary">{learning.percent}%</span>
            </span>
            <span className="block h-2 rounded-full bg-surface-3">
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: learning.percent + "%" }}
              />
            </span>
          </Link>
          <section
            aria-labelledby="today-due"
            className="panel flex items-center justify-between gap-4 lg:col-start-2 lg:row-start-1"
          >
            <div>
              <h2 id="today-due" className="mb-1 text-title text-text">
                Flashcards due
              </h2>
              <p className="m-0 text-body text-text-2">{dueLabel(view.due)}</p>
            </div>
            <Link
              href={view.due.href}
              className="shrink-0 rounded-md bg-primary px-6 py-4 text-label text-on-primary"
            >
              {view.due.count ? "Start review" : "Open review"}
            </Link>
          </section>
          <section
            aria-labelledby="today-plan"
            className="panel lg:col-start-1 lg:row-start-2"
          >
            <div className="flex items-center justify-between">
              <h2 id="today-plan" className="m-0 text-title text-text">
                Today’s plan
              </h2>
              <Link className="text-label" href="/pyq">
                PYQ practice
              </Link>
            </div>
            <ul className="m-0 list-none p-0 pt-2">
              {view.plan.map((item) => (
                <li key={item.kind} className="border-border [&+li]:border-t">
                  <Link
                    className="flex items-center gap-4 py-3 text-body text-text"
                    href={item.href}
                  >
                    <span
                      className="grid size-6 shrink-0 place-items-center rounded-xs border border-border-strong bg-surface-2 text-secondary"
                      aria-hidden
                    >
                      {item.done ? "✓" : ""}
                    </span>
                    <span>
                      {item.kind}: {item.label}
                      <span className="sr-only">
                        {item.done ? ", done" : ", to do"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section
            aria-labelledby="today-mastery"
            className="panel lg:col-start-2 lg:row-start-2"
          >
            <h2 id="today-mastery" className="m-0 text-title text-text">
              Subject mastery
            </h2>
            <div className="grid grid-cols-3 pt-4">
              {view.mastery.map((ring) => (
                <MasteryRing key={ring.id} ring={ring} />
              ))}
            </div>
          </section>
        </div>
      )}
      <StudyNav active="Today" wide />
    </main>
  );
}
