"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StudyNav } from "./StudyNav";
import { sets } from "../lib/questions";
import { loadResults } from "../lib/history";
import { collections, search, type Collection } from "../lib/library";
import { EmptyState } from "./EmptyState";

// Downloads from the design is left out: offline storage is Android only.
const tabs = ["Bookmarks", "Collections", "Notes"] as const;
type Tab = (typeof tabs)[number];
const tint: Record<string, string> = {
  physics: "text-primary",
  chemistry: "text-secondary",
  mathematics: "text-warning",
};
const short: Record<string, string> = {
  physics: "Phy",
  chemistry: "Chem",
  mathematics: "Math",
};
const empty = {
  Bookmarks: {
    illustration: "bookmarks",
    title: "No bookmarks yet",
    message:
      "Bookmarking questions is not available yet. Saved questions will appear here.",
  },
  Notes: {
    illustration: "notes",
    title: "No notes yet",
    message:
      "Notes are not available yet. Notes from lessons will appear here.",
  },
} as const satisfies Record<
  Exclude<Tab, "Collections">,
  Parameters<typeof EmptyState>[0]
>;

function SearchIcon() {
  return (
    <svg
      aria-hidden
      className="shrink-0 text-text-2"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 5 5" />
    </svg>
  );
}

function Card({ item }: { item: Collection }) {
  const mixed = item.subjects.length > 1;
  return (
    <article className="panel flex flex-col justify-between gap-3">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1">
          {item.subjects.map((id) => (
            <span key={id} className={"chip py-0.5 " + tint[id]}>
              {mixed ? short[id] : sets[id].name}
            </span>
          ))}
        </div>
        <h2 className="m-0 text-title-sm text-text">{item.title}</h2>
        <p className="text-body-sm text-text-2">
          {item.total} {item.total === 1 ? "question" : "questions"}
          {item.solved !== undefined && " · " + item.solved + " solved"}
        </p>
        {item.solved !== undefined && (
          <div
            role="progressbar"
            aria-label={item.title + " solved"}
            aria-valuenow={item.solved}
            aria-valuemin={0}
            aria-valuemax={item.total}
            className="h-1.5 overflow-hidden rounded-full bg-surface-3"
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: (100 * item.solved) / item.total + "%" }}
            />
          </div>
        )}
      </div>
      <Link
        href={item.href}
        aria-label={"Practice " + item.title}
        className="rounded-md bg-primary px-3 py-2 text-center text-label text-on-primary no-underline"
      >
        Practice
      </Link>
    </article>
  );
}

export default function Library() {
  const [results, setResults] = useState<Record<string, number[]>>();
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<Tab>("Collections");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    try {
      setResults(loadResults(localStorage));
    } catch {
      setError(true);
      setResults({});
    }
  }, []);
  useEffect(() => {
    if (searching) input.current?.focus();
  }, [searching]);
  function move(index: number) {
    const next = (index + tabs.length) % tabs.length;
    setTab(tabs[next]);
    tabRefs.current[next]?.focus();
  }
  const shown = results && search(collections(results), query);
  return (
    <main className="study library mx-auto my-0 max-w-xl space-y-4 pb-24 md:max-w-3xl">
      <header className="space-y-2">
        <div className="flex items-center justify-between">
          <h1 className="m-0 text-title-lg text-text">Library</h1>
          <button
            type="button"
            aria-label="Search library"
            aria-expanded={searching}
            aria-controls="library-search"
            className="icon"
            onClick={() => {
              setSearching(!searching);
              setQuery("");
            }}
          >
            <SearchIcon />
          </button>
        </div>
        {searching && (
          <div
            id="library-search"
            className="flex items-center gap-2 rounded-md border border-border-strong bg-surface px-3 outline-2 outline-offset-2 outline-focus-ring focus-within:border-primary has-[:focus-visible]:outline"
          >
            <SearchIcon />
            <input
              ref={input}
              type="search"
              aria-label="Search collections"
              placeholder="Search collections"
              className="min-h-11 w-full border-0 bg-surface p-0 text-body-sm text-text placeholder:text-text-3 focus-visible:outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        )}
        <div
          role="tablist"
          aria-label="Library sections"
          className="flex gap-6"
        >
          {tabs.map((name, i) => (
            <button
              key={name}
              ref={(node) => {
                tabRefs.current[i] = node;
              }}
              type="button"
              role="tab"
              id={"tab-" + name}
              aria-selected={tab === name}
              aria-controls={"panel-" + name}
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
        id={"panel-" + tab}
        aria-labelledby={"tab-" + tab}
        className="space-y-4"
      >
        {tab !== "Collections" ? (
          <EmptyState {...empty[tab]} />
        ) : (
          <>
            {error && (
              <p role="alert" className="text-body-sm">
                Browser storage unavailable. Collections show without your
                progress.
              </p>
            )}
            {!shown ? (
              <div
                aria-busy="true"
                className="grid grid-cols-2 gap-3 md:grid-cols-3"
              >
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="panel h-40 bg-surface-2" />
                ))}
              </div>
            ) : shown.length === 0 ? (
              <EmptyState
                illustration="search"
                title="No matching collections"
                message={
                  "No collections match “" +
                  query +
                  "”. Try a shorter search, or clear it to see every collection."
                }
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {shown.map((item) => (
                  <Card key={item.id} item={item} />
                ))}
              </div>
            )}
          </>
        )}
      </section>
      <StudyNav active="Practice" wide />
    </main>
  );
}
