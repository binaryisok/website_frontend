"use client";
import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { authenticate, forgetDeadline } from "./actions";
import { Retention } from "../../components/Retention";
import {
  EMAIL_MAX,
  PASSWORD_MAX,
  firstInvalid,
  validateCredentials,
  type CredentialErrors,
  type CredentialField,
} from "../../lib/credentials";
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
  // Fields are checked inline against the auth request schema instead of with
  // the browser's bubbles, which stay over the button after the field is fixed.
  const [errors, setErrors] = useState<CredentialErrors>({});
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const adult = useRef<HTMLInputElement>(null);
  const fields = { email, password, adult };
  const check = () =>
    validateCredentials({
      email: email.current?.value ?? "",
      password: password.current?.value ?? "",
      register: Boolean(register && !restoring),
      adult: adult.current?.checked,
    });
  // Once a field shows a message, editing it re-checks only that field.
  const recheck = (field: CredentialField) => {
    if (errors[field]) setErrors({ ...errors, [field]: check()[field] });
  };
  const invalid = (field: CredentialField) => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });
  const message = (field: CredentialField) =>
    errors[field] && (
      <p id={`${field}-error`} className="mt-2 text-body-sm text-error">
        {errors[field]}
      </p>
    );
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
        noValidate
        onSubmit={(event) => {
          const found = check();
          setErrors(found);
          const first = firstInvalid(found);
          if (!first) return;
          event.preventDefault();
          fields[first].current?.focus();
        }}
      >
        <input
          type="hidden"
          name="mode"
          value={restoring ? "restore" : register ? "register" : "login"}
        />
        <div>
          <label>
            Email
            <input
              ref={email}
              type="email"
              name="email"
              maxLength={EMAIL_MAX}
              autoComplete="email"
              className="panel mt-1 w-full"
              {...invalid("email")}
              onChange={() => recheck("email")}
            />
          </label>
          {message("email")}
        </div>
        <div>
          <label>
            Password (12–128 characters)
            <input
              ref={password}
              type="password"
              name="password"
              maxLength={PASSWORD_MAX}
              autoComplete={register ? "new-password" : "current-password"}
              className="panel mt-1 w-full"
              {...invalid("password")}
              onChange={() => recheck("password")}
            />
          </label>
          {message("password")}
        </div>
        {register && (
          <div>
            <label className="flex items-start gap-3">
              <input
                ref={adult}
                className="mt-1 size-4"
                type="checkbox"
                name="adult"
                {...invalid("adult")}
                onChange={() => recheck("adult")}
              />
              I confirm I am 18 years old or older.
            </label>
            {message("adult")}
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
            setErrors({});
          }}
        >
          {register ? "Use existing account" : "Create an account"}
        </button>
      )}
    </main>
  );
}
