"use client";
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { checkSession, requestDeletion } from "../auth/actions";
export default function Settings() {
  const [email, setEmail] = useState<string | null>();
  useEffect(() => {
    void checkSession().then(setEmail);
  }, []);
  const [error, action, pending] = useActionState(requestDeletion, "");
  return (
    <main className="mx-auto max-w-xl space-y-6">
      <Link className="underline" href="/">
        ← Study desk
      </Link>
      <h1>Account settings</h1>
      {email ? (
        <>
          <p className="break-all">{email}</p>
          <section className="panel space-y-3">
            <h2>Download a copy</h2>
            <p>Save your account and study data as a JSON file.</p>
            <form action="/settings/export" method="get">
              <button>Export data</button>
            </form>
          </section>
          <section className="panel space-y-4">
            <h2>Delete account</h2>
            <p>
              This signs you out on all devices. You have 30 days to restore
              your account before permanent deletion.
            </p>
            <form action={action} className="grid gap-4">
              <label>
                Confirm password
                <input
                  className="panel mt-1 w-full"
                  type="password"
                  autoComplete="current-password"
                  required
                  name="password"
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <button disabled={pending}>
                {pending ? "Requesting deletion…" : "Request deletion"}
              </button>
            </form>
          </section>
          <Link className="block underline" href="/retention">
            Retention notice
          </Link>
        </>
      ) : (
        <p>
          {email === null
            ? "Service unavailable. Please try again."
            : "Checking session…"}
        </p>
      )}
    </main>
  );
}
