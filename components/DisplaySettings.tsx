"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  LIGHT_QUERY,
  PREFERENCES_EVENT,
  applyPreferences,
  loadPreferences,
  savePreferences,
  type Preferences,
} from "../lib/preferences";

type Choice<K extends keyof Preferences> = {
  value: Preferences[K];
  label: string;
  help?: string;
};

const groups: {
  [K in keyof Preferences]: { title: string; choices: Choice<K>[] };
} = {
  theme: {
    title: "Theme",
    choices: [
      { value: "dark", label: "Dark" },
      { value: "light", label: "Light" },
      {
        value: "system",
        label: "Match device",
        help: "Follows the light or dark setting of this device",
      },
    ],
  },
  textSize: {
    title: "Text size",
    choices: [
      { value: "default", label: "Default" },
      { value: "large", label: "Large", help: "Text at 112.5%" },
      { value: "larger", label: "Larger", help: "Text at 125%" },
    ],
  },
  motion: {
    title: "Motion",
    choices: [
      {
        value: "system",
        label: "Match device",
        help: "Reduces motion when this device asks for it",
      },
      {
        value: "reduce",
        label: "Reduce motion",
        help: "Movement becomes a short fade and tutor answers appear one sentence at a time",
      },
    ],
  },
};

function Group<K extends keyof Preferences>({
  name,
  value,
  onChange,
}: {
  name: K;
  value: Preferences[K];
  onChange: (value: Preferences[K]) => void;
}) {
  const { title, choices } = groups[name];
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-2 px-1 text-label text-text-2">{title}</legend>
      <div className="overflow-hidden rounded-md border border-border bg-surface">
        {choices.map((choice) => {
          const id = `${name}-${choice.value}`;
          const help = choice.help && id + "-help";
          return (
            <label
              key={choice.value}
              className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border p-4 last:border-b-0 has-[:checked]:bg-surface-2"
            >
              <input
                type="radio"
                className="size-5 shrink-0"
                name={name}
                value={choice.value}
                checked={value === choice.value}
                aria-labelledby={id + "-label"}
                aria-describedby={help || undefined}
                onChange={() => onChange(choice.value)}
              />
              <span className="flex min-w-0 flex-col gap-1">
                <span id={id + "-label"} className="text-body text-text">
                  {choice.label}
                </span>
                {help && (
                  <span id={help} className="text-body-sm text-text-2">
                    {choice.help}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function DisplaySettings() {
  const [preferences, setPreferences] = useState<Preferences>();
  const [status, setStatus] = useState("");
  useEffect(() => {
    setPreferences(loadPreferences(localStorage));
  }, []);

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    if (!preferences) return;
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    applyPreferences(
      document.documentElement,
      next,
      matchMedia(LIGHT_QUERY).matches,
    );
    window.dispatchEvent(new Event(PREFERENCES_EVENT));
    setStatus(
      savePreferences(localStorage, next)
        ? "Saved in this browser."
        : "This browser could not save the setting, so it lasts until you reload the page.",
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-10 pt-2 sm:my-0">
      <header className="sticky top-0 z-10 -mx-4 flex items-center gap-3 bg-bg px-4 py-3">
        <Link
          href="/"
          aria-label="Back to study desk"
          className="grid size-11 place-items-center rounded-full text-text hover:bg-surface-2"
        >
          <svg
            aria-hidden
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 12H5m6-6-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="m-0 text-title-lg text-text">Display</h1>
      </header>
      <p className="text-body-sm text-text-2">
        These settings apply to this browser only and need no account.
      </p>
      {preferences ? (
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => event.preventDefault()}
        >
          <Group
            name="theme"
            value={preferences.theme}
            onChange={(value) => update("theme", value)}
          />
          <Group
            name="textSize"
            value={preferences.textSize}
            onChange={(value) => update("textSize", value)}
          />
          <Group
            name="motion"
            value={preferences.motion}
            onChange={(value) => update("motion", value)}
          />
        </form>
      ) : null}
      <p role="status" className="text-body-sm text-text-2">
        {preferences ? status : "Loading display settings…"}
      </p>
    </main>
  );
}
