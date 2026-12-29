"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { StudyNav } from "../../components/StudyNav";
import { sets } from "../../lib/questions";
import { loadResults, misses } from "../../lib/history";

export default function Dashboard() {
  const [results, setResults] = useState<Record<string, number[]>>({});
  useEffect(() => {
    try {
      setResults(loadResults(localStorage));
    } catch {
      /* Practice remains available without storage. */
    }
  }, []);
  const subjects = Object.keys(sets);
  const next = subjects.find((id) => !results[id]) ?? subjects[0];
  const due = Object.entries(results).reduce(
    (sum, [id, answers]) => sum + misses(id, answers).length,
    0,
  );
  const progress = Math.round(
    (Object.keys(results).length / subjects.length) * 100,
  );
  return (
    <main className="study mx-auto my-0 max-w-xl space-y-4 pb-20">
      <header className="flex items-center justify-between">
        <h1 className="m-0 text-title text-text">Today</h1>
        <span className="chip">JEE Main</span>
      </header>
      <div className="pt-3">
        <h2 className="text-headline">Your study desk</h2>
        <span className="chip">
          <span className="text-secondary">●</span>{" "}
          {Object.keys(results).length} of {subjects.length} sets complete
        </span>
      </div>
      <Link className="panel space-y-2" href={"/practice/" + next}>
        <div className="flex justify-between text-body-sm text-text-2">
          Continue learning{" "}
          <span className="chip text-primary">{sets[next].name}</span>
        </div>
        <h2 className="text-title">{sets[next].topic}</h2>
        <div className="flex justify-between text-label-sm text-text-2">
          Practice progress <span className="text-primary">{progress}%</span>
        </div>
        <div className="h-1 rounded-full bg-surface-3">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: progress + "%" }}
          />
        </div>
      </Link>
      <section className="panel flex items-center justify-between">
        <div>
          <h2 className="mb-1 text-title">Review due</h2>
          <p className="text-body-sm text-text-2">
            {due} missed {due === 1 ? "question" : "questions"}
          </p>
        </div>
        <Link
          href="/review"
          className="rounded-md bg-primary p-4 text-label text-on-primary"
        >
          Start review
        </Link>
      </section>
      <section className="panel">
        <div className="flex justify-between">
          <h2 className="text-title">Today’s plan</h2>
          <Link className="text-label" href="/pyq">
            PYQ practice
          </Link>
        </div>
        {subjects.map((id) => (
          <Link
            className="flex items-center gap-3 border-border py-3 text-body text-text [&+a]:border-t last:pb-0"
            key={id}
            href={"/practice/" + id}
          >
            <span
              className="grid size-5 shrink-0 place-items-center rounded-xs border border-border-strong bg-surface-2 text-secondary"
              aria-label={results[id] ? "Completed" : "Pending"}
            >
              {results[id] ? "✓" : ""}
            </span>
            {sets[id].name} · {sets[id].topic}
          </Link>
        ))}
      </section>
      <section className="panel">
        <h2 className="text-title">Subject scores</h2>
        <div className="grid grid-cols-3 pt-2">
          {subjects.map((id, i) => {
            const percent = results[id]
              ? Math.round(
                  100 *
                    (1 - misses(id, results[id]).length / results[id].length),
                )
              : null;
            return (
              <div key={id} className="text-center text-label-sm">
                <div className="relative mx-auto mb-2 grid size-16 place-items-center">
                  <svg
                    aria-hidden
                    className={
                      "absolute inset-0 -rotate-90 " +
                      ["text-primary", "text-secondary", "text-warning"][i]
                    }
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
                    <circle
                      cx="32"
                      cy="32"
                      r="29"
                      stroke="currentColor"
                      pathLength="100"
                      strokeDasharray={(percent ?? 0) + " 100"}
                      strokeLinecap="round"
                    />
                  </svg>
                  {percent === null ? "—" : percent + "%"}
                </div>
                {sets[id].name}
              </div>
            );
          })}
        </div>
      </section>
      <StudyNav active="Today" />
    </main>
  );
}
