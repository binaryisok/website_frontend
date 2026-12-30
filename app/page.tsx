import { routeMetadata } from "../lib/metadata";
import Link from "next/link";
import { sets } from "../lib/questions";
import { StudyNav } from "../components/StudyNav";
import { tools } from "../lib/home";
export const metadata = routeMetadata("/");

// Subject accents, as on the review decks (components/History.tsx).
const tint: Record<string, string> = {
  physics: "text-primary",
  chemistry: "text-secondary",
  mathematics: "text-warning",
};

// The brand mark, drawn like app/icon.svg with the primary tokens.
function Mark() {
  return (
    <svg
      aria-hidden
      width="32"
      height="32"
      viewBox="0 0 32 32"
      className="shrink-0 text-on-primary"
    >
      <rect width="32" height="32" rx="7" className="fill-primary" />
      <path
        d="M19 8v11a5 5 0 0 1-10 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
      className="shrink-0 text-text-3"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <header className="brand mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 md:max-w-3xl">
        <div className="flex items-center gap-3">
          <Mark />
          {/* tests/container.sh checks the served page for this exact tag, so
              its style comes from .brand h1 in app/globals.css. */}
          <h1>JEE Practice</h1>
        </div>
        <nav aria-label="Account" className="flex items-center gap-4">
          <Link className="text-label" href="/auth">
            Sign in
          </Link>
          <Link
            className="rounded-md border border-border-strong px-4 py-2 text-label text-text"
            href="/auth?mode=register"
          >
            Create account
          </Link>
        </nav>
      </header>
      <main className="study home mx-auto mb-0 mt-6 max-w-xl space-y-6 md:max-w-3xl">
        <section
          aria-labelledby="home-intro"
          className="panel space-y-4 bg-surface-2"
        >
          <p className="kicker m-0">Study desk</p>
          <h2 id="home-intro" className="m-0 text-headline text-text">
            Practise for JEE, one question at a time
          </h2>
          <p className="m-0 text-body text-text-2">
            Choose a subject. Check each answer and work through the solution.
            Ask the tutor when a step is unclear.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/dashboard"
              className="rounded-md bg-primary px-5 py-3 text-label text-on-primary"
            >
              Plan today
            </Link>
            <Link
              href="/tutor"
              className="rounded-md border border-border-strong px-5 py-3 text-label text-text"
            >
              Ask the tutor
            </Link>
          </div>
          <span className="chip">
            <span aria-hidden className="text-secondary">
              ●
            </span>
            Original practice questions · No account required
          </span>
        </section>

        <section aria-labelledby="home-sets" className="space-y-3">
          <h2 id="home-sets" className="m-0 text-title text-text">
            Quick sets
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {Object.entries(sets).map(([id, s], i) => (
              <Link
                className="panel flex flex-col gap-2 hover:shadow-lg"
                key={id}
                href={"/practice/" + id}
              >
                <span className="flex items-center justify-between text-label-sm text-text-2">
                  <span className={tint[id] ?? "text-primary"}>0{i + 1}</span>
                  {s.questions.length} questions
                </span>
                <span className="mt-4 block text-title text-text">
                  {s.name}
                </span>
                <span className="block text-body-sm text-text-2">
                  {s.topic}
                </span>
                <span className="mt-2 block text-label text-primary">
                  Start set →
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="home-tools" className="space-y-3">
          <h2 id="home-tools" className="m-0 text-title text-text">
            Study tools
          </h2>
          <ul className="panel m-0 list-none px-4 py-0">
            {tools.map(({ id, label, href, about }) => (
              <li key={id} className="border-border [&+li]:border-t">
                <Link
                  className="flex items-center gap-4 py-3 text-text"
                  href={href}
                  aria-describedby={"home-tool-" + id}
                >
                  <span className="flex-1">
                    <span className="block text-body">{label}</span>
                    <span
                      id={"home-tool-" + id}
                      aria-hidden
                      className="block text-body-sm text-text-2"
                    >
                      {about}
                    </span>
                  </span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      {/* The footer ends the page, so it leaves the room for the fixed study
          bar that the other study screens leave at the end of their main. */}
      <footer className="mx-auto mt-6 flex max-w-xl flex-wrap gap-5 border-t border-border pb-24 pt-5 text-body-sm md:max-w-3xl">
        <Link className="underline" href="/settings">
          Account settings
        </Link>
        <Link className="underline" href="/settings/display">
          Display settings
        </Link>
        <Link className="underline" href="/retention">
          Retention notice
        </Link>
      </footer>
      {/* The study desk has no tab of its own, so no tab is marked current. */}
      <StudyNav wide />
    </>
  );
}
