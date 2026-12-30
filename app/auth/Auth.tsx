"use client";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import Link from "next/link";
import { authenticate, forgetDeadline } from "./actions";
import { Onboarding } from "./Onboarding";
import {
  EMAIL_MAX,
  PASSWORD_MAX,
  firstInvalid,
  validateCredentials,
  type CredentialErrors,
  type CredentialField,
} from "../../lib/credentials";
import type { OnboardingStep } from "../../lib/onboarding";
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
  // A new account starts with the age and data step (first-run onboarding).
  // The email, password and Create account button come after it.
  const [step, setStep] = useState<OnboardingStep>("onboarding");
  const onboarding = register && step === "onboarding";
  // True once step 1 is done: its boxes stay checked on Back, and focus
  // follows the step without being taken on the first render.
  const [confirmed, setConfirmed] = useState(false);
  // Fields are checked inline against the auth request schema instead of with
  // the browser's bubbles, which stay over the button after the field is fixed.
  const [errors, setErrors] = useState<CredentialErrors>({});
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const fields: Partial<
    Record<CredentialField, RefObject<HTMLInputElement | null>>
  > = { email, password };
  useEffect(() => {
    if (confirmed && step === "credentials") email.current?.focus();
  }, [confirmed, step]);
  const check = () =>
    validateCredentials({
      email: email.current?.value ?? "",
      password: password.current?.value ?? "",
      register: Boolean(register && !restoring),
      adult: step === "credentials",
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
      ) : (
        !register && <p>Use your study account to open the tutor.</p>
      )}
      {onboarding ? (
        <Onboarding
          confirmed={confirmed}
          onContinue={() => {
            setConfirmed(true);
            setStep("credentials");
          }}
        />
      ) : (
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
            fields[first]?.current?.focus();
          }}
        >
          <input
            type="hidden"
            name="mode"
            value={restoring ? "restore" : register ? "register" : "login"}
          />
          {register && (
            <>
              <h2>Step 2 of 2: Email and password</h2>
              {/* Confirmed on step 1; the server action checks them again. */}
              <input type="hidden" name="adult" value="on" />
              <input type="hidden" name="consent" value="on" />
            </>
          )}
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
            <button
              type="submit"
              formAction="/settings/export"
              formMethod="post"
            >
              Export data
            </button>
          )}
          {register && (
            <button
              disabled={pending}
              type="button"
              className="link"
              onClick={() => setStep("onboarding")}
            >
              Back to age and data
            </button>
          )}
        </form>
      )}
      {deadline ? (
        <form action={forgetDeadline}>
          <button type="submit">Use another account</button>
        </form>
      ) : (
        <button
          disabled={pending}
          type="button"
          className="link"
          onClick={() => {
            toggle(!register);
            setErrors({});
            setConfirmed(false);
            setStep("onboarding");
          }}
        >
          {register ? "Use existing account" : "Create an account"}
        </button>
      )}
    </main>
  );
}
