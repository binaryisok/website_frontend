"use client";
import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { authenticate, forgetDeadline } from "./actions";
import { Retention } from "../../components/Retention";
export default function Auth({
  blocked: deadline,
  register: registering = false,
}: {
  blocked?: string;
  register?: boolean;
}) {
  const restoring = deadline && deadline !== "closed" && deadline !== "pending";
  const [register, toggle] = useState(registering && !deadline);
  const [error, action, pending] = useActionState(authenticate, "");
  // The age confirmation is checked inline instead of with the browser's
  // `required` bubble, which stays over Create account after the box is checked.
  const [unconfirmed, setUnconfirmed] = useState(false);
  const adult = useRef<HTMLInputElement>(null);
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
      <form
        action={action}
        className="my-6 grid gap-5"
        onSubmit={(event) => {
          if (!register || restoring || adult.current?.checked) return;
          event.preventDefault();
          setUnconfirmed(true);
          adult.current?.focus();
        }}
      >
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
          <div>
            <label className="flex items-start gap-3">
              <input
                ref={adult}
                className="mt-1 size-4"
                type="checkbox"
                name="adult"
                aria-invalid={unconfirmed}
                aria-describedby={unconfirmed ? "adult-error" : undefined}
                onChange={(event) => {
                  if (event.target.checked) setUnconfirmed(false);
                }}
              />
              I confirm I am 18 years old or older.
            </label>
            {unconfirmed && (
              <p id="adult-error" className="mt-2 text-body-sm text-error">
                Confirm you are 18 or older to register.
              </p>
            )}
          </div>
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
          onClick={() => {
            toggle(!register);
            setUnconfirmed(false);
          }}
        >
          {register ? "Use existing account" : "Create an account"}
        </button>
      )}
    </main>
  );
}
