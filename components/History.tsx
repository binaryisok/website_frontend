"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sets } from "../lib/questions";
import { clearResults, loadResults, misses } from "../lib/history";
import Practice from "./Practice";
export default function History() {
  const [results, setResults] = useState<Record<string, number[]>>();
  const [error, setError] = useState(false);
  const [active, setActive] = useState<string>();
  function refresh() {
    try {
      setResults(loadResults(localStorage));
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
  return (
    <main>
      <Link href="/">← All subjects</Link>
      <h1>My review</h1>
      <p>
        Only your latest completed set per subject is kept in this browser.
        Anyone using this profile can see it. Clearing site data removes it.
      </p>
      {error ? (
        <p role="alert">
          Browser storage unavailable. Practice is still available.
        </p>
      ) : !results ? (
        <p>Loading…</p>
      ) : Object.keys(results).length === 0 ? (
        <h2 className="mt-8">Complete a set to see your results here.</h2>
      ) : (
        <>
          {Object.entries(results).map(([id, answers]) => {
            const count = misses(id, answers).length;
            return (
              <section className="panel my-6" key={id}>
                <h2>
                  {sets[id].name} · {answers.length - count} / {answers.length}
                </h2>
                {count ? (
                  <button onClick={() => setActive(id)}>
                    Retry missed ({count})
                  </button>
                ) : (
                  <p>All correct</p>
                )}
              </section>
            );
          })}
          <button onClick={reset}>Clear results</button>
        </>
      )}
    </main>
  );
}
