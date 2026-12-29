"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { authenticate, forgetDeadline } from "./actions";
import { Retention } from "../../components/Retention";
export default function Auth({ blocked: deadline }: { blocked?: string }) {
  const restoring = deadline && deadline !== "closed" && deadline !== "pending";
  const [register, toggle] = useState(false);
  const [error, action, pending] = useActionState(authenticate, "");
  return (
    <main className="mx-auto max-w-md">
      <Link href="/" className="underline">
        ← Study desk
      </Link>
      <h1>{register ? "Create account" : "Sign in"}</h1>
      {deadline ? (
        <div className="panel" role="status">
          <h2>Account scheduled for deletion</h2>
          {deadline === "closed" ? (
            "The restore window has closed."
          ) : deadline === "pending" ? (
            "Sign in to check the exact restore deadline."
          ) : (
            <>
              Restore before{" "}
              <time dateTime={deadline}>
                {new Date(deadline).toUTCString()}
              </time>
              .
            </>
          )}
          <p className="mt-2">
            Enter your email and password to{" "}
            {restoring ? "restore your account or " : ""}download your data
            before permanent deletion.
          </p>
        </div>
      ) : register ? (
        <div className="space-y-2 text-sm">
          <Retention />
          <Link className="underline" href="/retention">
            Retention notice
          </Link>
        </div>
      ) : (
        <p>Use your study account to open the tutor.</p>
      )}
      <form action={action} className="my-6 grid gap-5">
        <input
          type="hidden"
          name="mode"
          value={restoring ? "restore" : register ? "register" : "login"}
        />
        <label>
          Email
          <input
            required
            type="email"
            name="email"
            maxLength={254}
            autoComplete="email"
            className="panel mt-1 w-full"
          />
        </label>
        <label>
          Password (12–128 characters)
          <input
            required
            type="password"
            name="password"
            minLength={12}
            maxLength={128}
            autoComplete={register ? "new-password" : "current-password"}
            className="panel mt-1 w-full"
          />
        </label>
        {register && (
          <label className="flex items-start gap-3">
            <input
              className="mt-1 size-4"
              type="checkbox"
              required
              name="adult"
            />
            I confirm I am 18 years old or older.
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        {deadline !== "closed" && (
          <button disabled={pending}>
            {pending
              ? "Connecting…"
              : restoring
                ? "Restore"
                : register
                  ? "Create account"
                  : "Sign in"}
          </button>
        )}
        {deadline && (
          <button type="submit" formAction="/settings/export" formMethod="post">
            Export data
          </button>
        )}
      </form>
      {deadline ? (
        <form action={forgetDeadline}>
          <button type="submit">Use another account</button>
        </form>
      ) : (
        <button
          disabled={pending}
          type="button"
          className="border-0 p-0 underline"
          onClick={() => toggle(!register)}
        >
          {register ? "Use existing account" : "Create an account"}
        </button>
      )}
    </main>
  );
}
