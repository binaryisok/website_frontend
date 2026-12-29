"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StudyNav } from "./StudyNav";
import { sets } from "../lib/questions";
import { loadResults } from "../lib/history";
import {
  attempts,
  chapterTests,
  mocks,
  recommend,
  type Attempt,
  type Test,
} from "../lib/assessment";

const tabs = [
  "Recommended",
  "Mocks",
  "Chapter tests",
  "Custom",
  "History",
] as const;
type Tab = (typeof tabs)[number];
const tint: Record<string, string> = {
  physics: "text-primary",
  chemistry: "text-secondary",
  mathematics: "text-warning",
};
const slug = (tab: Tab) => tab.toLowerCase().replace(/\s+/g, "-");
const count = (n: number) => n + (n === 1 ? " question" : " questions");
const action =
  "rounded-md bg-primary px-6 py-2 text-center text-label text-on-primary no-underline";

function Chips({ subjects }: { subjects: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {subjects.map((id) => (
        <span key={id} className={"chip " + tint[id]}>
          {sets[id].name}
        </span>
      ))}
    </div>
  );
}

function TestCard({ test }: { test: Test }) {
  return (
    <article className="panel flex flex-col gap-3">
      <h2 className="m-0 text-title-sm text-text">{test.title}</h2>
      <p className="text-body-sm text-text-2">{count(test.questions)}</p>
      <Chips subjects={test.subjects} />
      <Link
        href={test.href}
        aria-label={"Start " + test.title}
        className={action + " self-start"}
      >
        Start
      </Link>
    </article>
  );
}

function AttemptRow({ attempt }: { attempt: Attempt }) {
  return (
    <li className="panel flex items-center justify-between gap-3">
      <span className="flex min-w-0 gap-1 text-title-sm text-text">
        <span className="truncate">{attempt.title + " "}</span>
        <span className="shrink-0">
          · {attempt.score}/{attempt.total}
        </span>
      </span>
      <Link
        href={attempt.href}
        aria-label={"Analyse " + attempt.title}
        className="shrink-0 text-label text-primary"
      >
        Analyse
      </Link>
    </li>
  );
}

function Attempts({ list }: { list: Attempt[] }) {
  return list.length === 0 ? (
    <p className="panel text-body-sm text-text-2">
      No attempts yet. Finished chapter tests appear here with your score.
    </p>
  ) : (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {list.map((attempt) => (
        <AttemptRow key={attempt.id} attempt={attempt} />
      ))}
    </ul>
  );
}

export default function Assessment() {
  const [results, setResults] = useState<Record<string, number[]>>();
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<Tab>("Recommended");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    try {
      setResults(loadResults(localStorage));
    } catch {
      setError(true);
      setResults({});
    }
  }, []);
  function move(index: number) {
    const next = (index + tabs.length) % tabs.length;
    setTab(tabs[next]);
    tabRefs.current[next]?.focus();
  }
  const pick = results && recommend(results);
  const done = results && attempts(results);
  return (
    <main className="study tests mx-auto my-0 max-w-xl space-y-4 pb-24 md:max-w-3xl">
      <header className="space-y-2">
        <h1 className="m-0 pt-3 text-title-lg text-text">Tests</h1>
        <div
          role="tablist"
          aria-label="Test sections"
          className="flex gap-6 overflow-x-auto [scrollbar-width:none]"
        >
          {tabs.map((name, i) => (
            <button
              key={name}
              ref={(node) => {
                tabRefs.current[i] = node;
              }}
              type="button"
              role="tab"
              className="shrink-0 whitespace-nowrap"
              id={"tab-" + slug(name)}
              aria-selected={tab === name}
              aria-controls={"panel-" + slug(name)}
              tabIndex={tab === name ? 0 : -1}
              onClick={() => setTab(name)}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight") move(i + 1);
                else if (event.key === "ArrowLeft") move(i - 1);
                else if (event.key === "Home") move(0);
                else if (event.key === "End") move(tabs.length - 1);
                else return;
                event.preventDefault();
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </header>
      <section
        role="tabpanel"
        id={"panel-" + slug(tab)}
        aria-labelledby={"tab-" + slug(tab)}
        // From 768 px, mock and chapter test cards sit two to a row.
        className={
          tab === "Mocks" || tab === "Chapter tests"
            ? "grid gap-4 md:grid-cols-2"
            : "space-y-4"
        }
      >
        {error && (tab === "Recommended" || tab === "History") && (
          <p role="alert" className="text-body-sm">
            Browser storage unavailable. Tests show without your past attempts.
          </p>
        )}
        {tab === "Mocks" &&
          mocks().map((test) => <TestCard key={test.id} test={test} />)}
        {tab === "Chapter tests" &&
          chapterTests().map((test) => <TestCard key={test.id} test={test} />)}
        {tab === "Custom" && (
          <p className="panel text-body-sm text-text-2">
            Building a custom test is not available yet. Custom tests will
            appear here.
          </p>
        )}
        {(tab === "Recommended" || tab === "History") && !results && (
          <div aria-busy="true" className="panel h-40 bg-surface-2" />
        )}
        {tab === "History" && done && <Attempts list={done} />}
        {tab === "Recommended" && pick && done && (
          <>
            <article
              aria-labelledby="recommended-title"
              className="panel flex flex-col gap-3"
            >
              <span className="text-label-sm text-text-2">
                Recommended for you
              </span>
              <h2
                id="recommended-title"
                className="m-0 text-title-lg text-text"
              >
                {pick.title}
              </h2>
              <p className="text-body-sm text-text-2">
                {count(pick.questions)} · Covering {pick.topics.join(", ")}.
              </p>
              <Chips subjects={pick.subjects} />
              <Link
                href={pick.href}
                aria-label={"Start " + pick.title}
                className={action + " self-start"}
              >
                Start
              </Link>
            </article>
            <h2 className="m-0 pt-2 text-title-sm text-text">
              Recent attempts
            </h2>
            <Attempts list={done.slice(0, 3)} />
          </>
        )}
      </section>
      <StudyNav active="Practice" wide />
    </main>
  );
}
