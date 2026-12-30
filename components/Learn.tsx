"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Answer } from "./Answer";
import { EmptyState } from "./EmptyState";
import {
  contents,
  isCorrect,
  loadSection,
  progress,
  saveSection,
  type Check,
  type Lesson,
  type Section,
} from "../lib/lessons";

// Bookmark and offline download from the design are left out: the backend has
// no bookmark endpoint and offline storage is Android only.
function Icon({ path }: { path: string }) {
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
    >
      <path d={path} />
    </svg>
  );
}

function ConceptCheck({ check }: { check: Check }) {
  const [choice, setChoice] = useState<number>();
  const right = choice !== undefined && isCorrect(check, choice);
  return (
    <section aria-label="Concept check" className="panel space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-title text-text">Concept check</h3>
        <span className="text-label-sm text-secondary">1 question</span>
      </div>
      <fieldset className="space-y-3">
        <legend className="mb-4 text-reading text-text">
          <Answer text={check.prompt} />
        </legend>
        {check.choices.map((text, i) => (
          <label className="option panel relative" key={i}>
            <input
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              type="radio"
              aria-label={text}
              name="concept-check"
              checked={choice === i}
              onChange={() => setChoice(i)}
            />
            <span aria-hidden>{"ABCD"[i]}</span>
            {text}
          </label>
        ))}
      </fieldset>
      <p
        role="status"
        className={"text-body-sm " + (right ? "text-success" : "text-error")}
      >
        {choice !== undefined && (
          <Answer text={right ? check.correct : check.incorrect} />
        )}
      </p>
    </section>
  );
}

function Reader({ section, index }: { section: Section; index: number }) {
  const [hint, setHint] = useState(false);
  const { example } = section;
  return (
    <>
      <section className="space-y-4">
        {section.body.map((text, i) => (
          <p key={i} className="m-0 text-reading text-text-2">
            <Answer text={text} />
          </p>
        ))}
        <div className="flex justify-end">
          <Link
            href="/tutor"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary px-4 text-label text-primary no-underline"
          >
            <Icon path="M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4" />
            Ask tutor
          </Link>
        </div>
      </section>
      {section.theorem && (
        <section
          aria-label="Theorem"
          className="theorem rounded-md border border-l-4 border-border-strong border-l-primary bg-surface-2 p-5"
        >
          <p className="kicker">Theorem</p>
          <p className="m-0 text-reading text-text">
            <Answer text={section.theorem} />
          </p>
        </section>
      )}
      {example && (
        <section aria-label="Worked example" className="panel space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="m-0 text-title text-text">Worked example</h3>
            {example.source && (
              <span className="text-label-sm text-text-2">
                {example.source}
              </span>
            )}
          </div>
          <p className="m-0 text-reading text-text">
            <Answer text={example.prompt} />
          </p>
          <ol className="m-0 list-none space-y-2 rounded-md border border-border-strong bg-bg p-4 text-reading text-text">
            {example.steps.map((step, i) => (
              <li key={i}>
                <Answer text={step} />
              </li>
            ))}
          </ol>
          <button
            type="button"
            aria-expanded={hint}
            aria-controls={"hint-" + index}
            className="flex w-full items-center justify-between border-border-strong bg-bg px-3 text-label font-medium text-primary"
            onClick={() => setHint(!hint)}
          >
            <span className="flex items-center gap-3">
              <Icon path="M9 18h6m-5 3h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3" />
              {hint ? "Hide hint" : "Show hint"}
            </span>
            <Icon path={hint ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
          </button>
          {hint && (
            <ul
              id={"hint-" + index}
              className="m-0 list-inside list-disc space-y-2 rounded-md border border-border-strong bg-bg p-3 text-body-sm text-text-2"
            >
              {example.hint.map((text, i) => (
                <li key={i}>
                  <Answer text={text} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {section.check && <ConceptCheck check={section.check} />}
    </>
  );
}

export default function Learn({ lesson }: { lesson: Lesson }) {
  const [index, setIndex] = useState<number>();
  const [error, setError] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    try {
      setIndex(loadSection(localStorage, lesson));
    } catch {
      setError(true);
      setIndex(0);
    }
  }, [lesson]);
  function go(next: number) {
    setIndex(next);
    moved.current = true;
    try {
      saveSection(localStorage, lesson, next);
    } catch {
      setError(true);
    }
  }
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    heading.current?.focus();
  }, [index]);
  const section = index === undefined ? undefined : lesson.sections[index];
  // A lesson without sections shows the empty state and the practice link.
  const blank = lesson.sections.length === 0;
  const value = index === undefined || blank ? 0 : progress(lesson, index);
  const last = blank || index === lesson.sections.length - 1;
  // 720px is layout.reading-max-width and 280px is layout.sidebar-width in
  // design-system/tokens.json. From 1280px the page widens past the body
  // column to fit the contents sidebar beside a full-width reader.
  return (
    <div className="study learn mx-auto max-w-[720px] pb-28 xl:mx-[calc(50%-516px)] xl:grid xl:w-[1032px] xl:max-w-none xl:grid-cols-[280px_720px] xl:gap-x-8">
      <nav
        aria-label="Lesson contents"
        className="hidden xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:block"
      >
        <div className="sticky top-0 space-y-3 pt-6">
          <p className="kicker">Contents</p>
          <ol className="m-0 list-none space-y-1 p-0">
            {index !== undefined &&
              contents(lesson, index).map((entry, i) => (
                <li key={i}>
                  <button
                    type="button"
                    aria-current={
                      entry.state === "current" ? "step" : undefined
                    }
                    className={
                      "w-full justify-start border-0 border-l-2 px-3 text-left text-label font-medium " +
                      (entry.state === "current"
                        ? "border-l-primary bg-surface-2 text-primary"
                        : entry.state === "done"
                          ? "border-l-border-strong bg-bg text-text"
                          : "border-l-border bg-bg text-text-2")
                    }
                    onClick={() => i !== index && go(i)}
                  >
                    {entry.title}
                  </button>
                </li>
              ))}
          </ol>
        </div>
      </nav>
      <header className="sticky top-0 z-10 -mx-4 bg-bg xl:col-start-2 xl:mx-0">
        <div className="flex items-center gap-3 px-4 py-3">
          <Link
            href="/dashboard"
            aria-label="Back to Today"
            className="grid size-11 shrink-0 place-items-center rounded-full text-text-2"
          >
            <Icon path="M19 12H5m6-6-6 6 6 6" />
          </Link>
          <div className="min-w-0">
            <h1 className="m-0 truncate text-title-lg text-text">
              {lesson.title}
            </h1>
            {/* Mathematics uses the same token as the library chips. */}
            <span className="chip mt-1 py-0.5 text-warning">
              {lesson.subject}
            </span>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          // Full bleed on phones; aligned with the reader column from 768 px.
          className="h-1 bg-surface-3 md:mx-4 xl:mx-0"
        >
          <div className="h-full bg-primary" style={{ width: value + "%" }} />
        </div>
      </header>
      <main className="my-6 space-y-6 xl:col-start-2">
        {error && (
          <p role="alert" className="text-body-sm">
            Browser storage unavailable. Your place in this lesson will not be
            saved.
          </p>
        )}
        {blank ? (
          <EmptyState
            illustration="lesson"
            title="No sections yet"
            message="This lesson has no sections yet. Practise questions on the topic in the meantime."
          />
        ) : index === undefined || !section ? (
          <div aria-busy="true" className="space-y-4">
            <div className="h-8 w-2/3 rounded-md bg-surface-2" />
            <div className="h-40 rounded-md bg-surface-2" />
          </div>
        ) : (
          <>
            <h2
              ref={heading}
              tabIndex={-1}
              className="m-0 text-headline text-text"
            >
              {index + 1}. {section.title}
            </h2>
            <Reader key={index} section={section} index={index} />
          </>
        )}
      </main>
      <footer className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-bg">
        <nav
          aria-label="Lesson sections"
          className="mx-auto grid max-w-[720px] grid-cols-2 gap-3 p-4 md:max-w-[752px] xl:max-w-[1032px] xl:grid-cols-[280px_344px_344px] xl:gap-x-8"
        >
          <button
            type="button"
            disabled={!index}
            // Sits under the reader column when the sidebar shows.
            className="flex items-center justify-center gap-2 bg-bg xl:col-start-2"
            onClick={() => go(index! - 1)}
          >
            <Icon path="m15 6-6 6 6 6" />
            Previous
          </button>
          {last ? (
            <Link
              href="/practice/mathematics"
              className="flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary text-label text-on-primary no-underline"
            >
              Practice questions
            </Link>
          ) : (
            <button
              type="button"
              disabled={index === undefined}
              className="primary flex items-center justify-center gap-2"
              onClick={() => go(index! + 1)}
            >
              Next section
              <Icon path="m9 6 6 6-6 6" />
            </button>
          )}
        </nav>
      </footer>
    </div>
  );
}
