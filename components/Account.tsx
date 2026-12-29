"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { accountProfile, logout, requestDeletion } from "../app/auth/actions";
import { initials, planLabel, type Plan } from "../lib/account";
import { PASSWORD_MAX, passwordError } from "../lib/credentials";

type Profile = { email: string; plan: Plan };
const card = "overflow-hidden rounded-md border border-border bg-surface";
const group = "m-0 px-1 text-label text-text-2";

function Group({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className={group}>
        {title}
      </h2>
      <div className={card}>{children}</div>
    </section>
  );
}

function DeleteAccount() {
  const dialog = useRef<HTMLDialogElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const [error, action, pending] = useActionState(requestDeletion, "");
  // Checked inline against the login password schema, so a password the
  // backend can only refuse with BAD_REQUEST is never sent.
  const [invalid, setInvalid] = useState<string>();
  return (
    <section
      aria-labelledby="delete-title"
      className="mt-2 flex flex-col gap-3 rounded-md border border-error bg-surface p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="delete-title" className="m-0 text-title-sm text-error">
          Delete account
        </h2>
        <p className="text-body-sm text-text-2">
          Permanently removes your progress. Export your data first. You will
          confirm with your password.
        </p>
      </div>
      <div className="pt-1">
        <button
          type="button"
          className="danger"
          aria-haspopup="dialog"
          onClick={() => {
            dialog.current?.showModal();
            // Start at the password, not the header's Close button.
            password.current?.focus();
          }}
        >
          Delete account
        </button>
      </div>
      {/* A bottom sheet on phones and a centred dialog from 640px, as in the
          reference. */}
      <dialog
        ref={dialog}
        aria-labelledby="confirm-title"
        aria-describedby="confirm-help"
        className="mb-0 w-full max-w-none rounded-b-none rounded-t-lg border-x-0 border-b-0 border-t border-border bg-surface-2 p-5 text-text sm:m-auto sm:max-w-md sm:rounded-lg sm:border"
      >
        <form
          action={action}
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            const found = passwordError(password.current?.value ?? "");
            setInvalid(found);
            if (!found) return;
            event.preventDefault();
            password.current?.focus();
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="confirm-title" className="m-0 text-title-sm text-error">
              Confirm account deletion
            </h2>
            <button
              type="button"
              aria-label="Close"
              className="close"
              onClick={() => dialog.current?.close()}
            >
              <svg
                aria-hidden
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <p id="confirm-help" className="text-body-sm text-text-2">
            This signs you out on all devices. You have 30 days to restore your
            account before permanent deletion.
          </p>
          <label className="flex flex-col gap-1 text-label text-text-2">
            Confirm password
            <input
              className="panel w-full text-body text-text"
              ref={password}
              type="password"
              autoComplete="current-password"
              maxLength={PASSWORD_MAX}
              name="password"
              aria-invalid={Boolean(invalid)}
              aria-describedby={invalid ? "confirm-password-error" : undefined}
              onChange={(event) => {
                if (invalid) setInvalid(passwordError(event.target.value));
              }}
            />
          </label>
          {invalid && (
            <p
              id="confirm-password-error"
              className="-mt-2 text-body-sm text-error"
            >
              {invalid}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button type="submit" className="danger" disabled={pending}>
              {pending ? "Requesting deletion…" : "Confirm delete"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}

export default function Account() {
  const [profile, setProfile] = useState<Profile | null>();
  useEffect(() => {
    void accountProfile().then(setProfile);
  }, []);
  return (
    <main className="account mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-10 pt-2 sm:my-0">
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
        <h1 className="m-0 text-title-lg text-text">Account</h1>
      </header>
      {profile ? (
        <>
          <section
            aria-labelledby="profile-email"
            className="flex items-center gap-4 rounded-md border border-border bg-surface p-4"
          >
            <span
              aria-hidden
              className="grid size-12 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-title-sm text-primary"
            >
              {initials(profile.email)}
            </span>
            <div className="min-w-0">
              <h2
                id="profile-email"
                title={profile.email}
                className="m-0 truncate text-title-sm text-text"
              >
                {profile.email}
              </h2>
              <p className="truncate text-body-sm text-text-2">
                {planLabel(profile.plan)}
              </p>
            </div>
          </section>
          <Group id="sign-in" title="Sign-in">
            <div className="flex flex-col gap-0.5 p-4">
              <span className="text-label text-text-2">Email</span>
              <span className="break-all text-body text-text">
                {profile.email}
              </span>
            </div>
          </Group>
          <Group id="data" title="Data">
            <form action="/settings/export" method="get">
              <button
                type="submit"
                className="row"
                aria-labelledby="export-label"
                aria-describedby="export-help"
              >
                <span className="flex min-w-0 flex-col gap-1">
                  <span id="export-label">Export my data</span>
                  <span id="export-help" className="text-body-sm text-text-2">
                    Account and study data as a JSON file
                  </span>
                </span>
                <svg
                  aria-hidden
                  className="shrink-0 text-text-2"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 4v11m-5-5 5 5 5-5M5 20h14" />
                </svg>
              </button>
            </form>
          </Group>
          <Group id="session" title="Session">
            <form action={logout}>
              <button type="submit" className="row">
                Sign out
              </button>
            </form>
          </Group>
          <DeleteAccount />
          <Link className="text-label" href="/retention">
            Retention notice
          </Link>
        </>
      ) : (
        <p role={profile === null ? "alert" : "status"}>
          {profile === null
            ? "Service unavailable. Please try again."
            : "Checking session…"}
        </p>
      )}
    </main>
  );
}
