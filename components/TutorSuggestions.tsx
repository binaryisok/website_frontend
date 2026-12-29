import Link from "next/link";
import { sets } from "../lib/questions";

const examples = Object.values(sets).flatMap((s) => s.questions);

export function subjectFor(question?: string) {
  return Object.values(sets).find((set) =>
    set.questions.some((q) => q.prompt === question),
  );
}

export function FollowUps({
  subject,
}: {
  subject: ReturnType<typeof subjectFor>;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <Link className="chip" href="/pyq">
        PYQ practice
      </Link>
      {!subject && (
        <Link className="chip" href="/worksheet">
          Create worksheet
        </Link>
      )}
      {!subject && (
        <Link className="chip" href="/evaluate">
          Evaluate worksheet
        </Link>
      )}
      {subject && (
        <Link
          className="chip"
          href={
            "/practice/" +
            Object.keys(sets).find((key) => sets[key] === subject)
          }
        >
          Try {subject.name}
        </Link>
      )}
    </div>
  );
}

export function PracticePrompts({
  open,
  disabled,
  ask,
}: {
  open: boolean;
  disabled: boolean;
  ask: (prompt: string) => void;
}) {
  return (
    <details open={open} className="mb-3 mt-auto">
      <summary className="chip cursor-pointer">Practice questions</summary>
      <div className="grid gap-2 my-3 sm:grid-cols-2">
        {examples.map((q) => (
          <button
            key={q.prompt}
            type="button"
            className="text-body-sm text-left bg-surface border-border-strong p-3"
            disabled={disabled}
            onClick={() => ask(q.prompt)}
          >
            {q.prompt}
          </button>
        ))}
      </div>
    </details>
  );
}
