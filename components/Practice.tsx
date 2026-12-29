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
    <main className="mx-auto max-w-xl">
      <Link href="/">← All subjects</Link>
      <h1>{name}</h1>
      {q ? (
        <section key={answers.length}>
          <p className="kicker">
            Question {answers.length + 1} of {questions.length}
          </p>
          <fieldset disabled={checked}>
            <legend className="py-5 text-xl font-medium">{q.prompt}</legend>
            {q.choices.map((text, i) => (
              <label
                className="panel mb-3 cursor-pointer has-[:checked]:ring-2 ring-current"
                key={i}
              >
                <input
                  className="mr-3"
                  type="radio"
                  name="choice"
                  checked={choice === i}
                  onChange={() => choose(i)}
                />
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
          <button
            className="mt-3"
            disabled={choice === undefined}
            onClick={advance}
          >
            {!checked
              ? "Check answer"
              : answers.length + 1 === questions.length
                ? "See results"
                : "Next question"}
          </button>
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
