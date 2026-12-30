import { routeMetadata } from "../lib/metadata";
import Link from "next/link";
import { sets } from "../lib/questions";
export const metadata = routeMetadata("/");
export default function Home() {
  return (
    <>
      {" "}
      <main>
        <p className="kicker">Study desk / Quick sets</p>
        <h1>JEE Practice</h1>
        <p>
          Choose a subject. Check each answer and work through the solution.
        </p>
        <nav aria-label="Account" className="flex flex-wrap gap-5">
          <Link className="underline" href="/auth">
            Sign in
          </Link>
          <Link className="underline" href="/auth?mode=register">
            Create account
          </Link>
        </nav>
        <div className="my-10 grid gap-4 sm:grid-cols-3">
          {Object.entries(sets).map(([id, s], i) => (
            <Link
              className="panel hover:shadow-lg"
              key={id}
              href={"/practice/" + id}
            >
              <span className="kicker">
                0{i + 1} / {s.questions.length} questions
              </span>
              <h2 className="mt-10">{s.name}</h2>
              <p>{s.topic}</p>
              <p className="mt-6 font-semibold">Start set →</p>
            </Link>
          ))}
        </div>
        <Link className="block underline mb-4" href="/tutor">
          Study tutor →
        </Link>
        <Link className="block underline mb-4" href="/review">
          My review
        </Link>
        <Link className="block underline mb-4" href="/pyq">
          PYQ practice
        </Link>
        <Link className="block underline mb-4" href="/learn">
          Learn: Maxima and Minima
        </Link>
        <Link className="block underline mb-4" href="/library">
          Library
        </Link>
        <Link className="block underline mb-4" href="/assessment">
          Tests
        </Link>
        <Link className="block underline mb-4" href="/evaluate">
          Evaluate an answer
        </Link>
        <small>Original practice questions · No account required</small>
      </main>
      <footer className="flex flex-wrap gap-5 border-t border-border py-5">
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
    </>
  );
}
