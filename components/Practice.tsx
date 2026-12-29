"use client";
import Link from "next/link";
import { useState } from "react";
import { sets } from "../lib/questions";
import { score } from "../lib/practice";
import { misses, saveResult } from "../lib/history";
export default function Practice({
  subject,
  previous,
  onReturn,
}: {
  subject: string;
  previous?: number[];
  onReturn?: () => void;
}) {
  const [saved, setSaved] = useState(false);
  const { name, questions: all } = sets[subject];
  const questions = previous
    ? misses(subject, previous).map((i) => all[i])
    : all;
  const [answers, setAnswers] = useState<number[]>([]);
  const [choice, choose] = useState<number>();
  const [checked, check] = useState(false);
  const q = questions[answers.length];
  function advance() {
    if (choice === undefined) return;
    if (!checked) {
      check(true);
      return;
    }
    const next = [...answers, choice];
    if (next.length === questions.length)
      setSaved(saveResult(subject, next, previous));
    setAnswers(next);
    choose(undefined);
    check(false);
  }
  return (
    <main className="study mx-auto my-0 max-w-xl pb-20">
      <header className="flex items-center justify-between border-b border-border pb-4">
        <h1 className="m-0 text-title text-text">{name}</h1>
        <Link className="chip" href="/">
          ← All subjects
        </Link>
      </header>
      {!previous && (
        <nav className="flex flex-wrap gap-2 py-3 border-b border-border">
          {Object.entries(sets).map(([id, set]) => (
            <Link
              className="chip aria-[current=page]:border-warning aria-[current=page]:text-warning"
              href={"/practice/" + id}
              aria-current={id === subject ? "page" : undefined}
              key={id}
            >
              {set.name}
            </Link>
          ))}
        </nav>
      )}
      {q ? (
        <section key={answers.length}>
          <p className="my-4 text-label">
            Question {answers.length + 1} of {questions.length}{" "}
            <span className="text-text-2">· Single correct</span>
          </p>
          <fieldset disabled={checked}>
            <legend className="panel mb-4 w-full text-reading">
              {q.prompt}
            </legend>
            {q.choices.map((text, i) => (
              <label className="option panel relative mb-3" key={i}>
                <input
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                  type="radio"
                  aria-label={text}
                  name="choice"
                  checked={choice === i}
                  onChange={() => choose(i)}
                />
                <span aria-hidden>{"ABCD"[i]}</span>
                {text}
              </label>
            ))}
          </fieldset>
          <div role="status">
            {checked && (
              <div className="my-6">
                <h2>
                  {choice === q.key ? "Correct" : "Incorrect"} ·{" "}
                  {q.choices[q.key]}
                </h2>
                {q.solution}
              </div>
            )}
          </div>
          <footer className="fixed inset-x-0 bottom-0 flex justify-center gap-3 border-t border-border bg-surface p-3">
            <button
              type="button"
              disabled={checked || choice === undefined}
              onClick={() => choose(undefined)}
            >
              Clear
            </button>
            <button
              className="w-48"
              disabled={choice === undefined}
              onClick={advance}
            >
              {!checked
                ? "Check answer"
                : answers.length + 1 === questions.length
                  ? "See results"
                  : "Next question"}
            </button>
          </footer>
        </section>
      ) : (
        <section>
          <h2 role="status">
            Score {score(questions, answers)} / {questions.length}
          </h2>
          <p className="my-4">
            {saved
              ? "Saved in this browser."
              : "Result not saved. Storage is unavailable or your previous result changed."}
          </p>
          {onReturn ? (
            <button onClick={onReturn}>Back to review</button>
          ) : (
            <>
              <button onClick={() => setAnswers([])}>Try again</button>
              <Link className="ml-4 underline" href="/review">
                My review
              </Link>
            </>
          )}
        </section>
      )}
    </main>
  );
}
