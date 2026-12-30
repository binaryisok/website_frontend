"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Retention } from "../../components/Retention";
import {
  firstUnconfirmed,
  validateOnboarding,
  type OnboardingErrors,
  type OnboardingField,
} from "../../lib/onboarding";

/**
 * Step 1 of a first-run registration: the 18+ attestation and the agreement
 * to the storage described in the retention notice. Continue is only reached
 * with both boxes checked; the credentials step then carries them to the
 * server action.
 */
export function Onboarding({
  confirmed,
  onContinue,
}: {
  confirmed: boolean;
  onContinue: () => void;
}) {
  const [errors, setErrors] = useState<OnboardingErrors>({});
  const adult = useRef<HTMLInputElement>(null);
  const consent = useRef<HTMLInputElement>(null);
  const fields = { adult, consent };
  // Coming back from the credentials step puts focus on the first box.
  useEffect(() => {
    if (confirmed) adult.current?.focus();
  }, [confirmed]);
  const check = () =>
    validateOnboarding({
      adult: adult.current?.checked,
      consent: consent.current?.checked,
    });
  const recheck = (field: OnboardingField) => {
    if (errors[field]) setErrors({ ...errors, [field]: check()[field] });
  };
  const box = (field: OnboardingField, label: string) => (
    <div>
      <label className="flex items-start gap-3">
        <input
          ref={fields[field]}
          className="mt-1 size-4"
          type="checkbox"
          name={field}
          defaultChecked={confirmed}
          aria-invalid={Boolean(errors[field])}
          aria-describedby={errors[field] ? `${field}-error` : undefined}
          onChange={() => recheck(field)}
        />
        {label}
      </label>
      {errors[field] && (
        <p id={`${field}-error`} className="mt-2 text-body-sm text-error">
          {errors[field]}
        </p>
      )}
    </div>
  );
  return (
    <form
      aria-labelledby="onboarding-step"
      className="my-6 grid gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const found = check();
        setErrors(found);
        const first = firstUnconfirmed(found);
        if (first) fields[first].current?.focus();
        else onContinue();
      }}
    >
      <h2 id="onboarding-step">Step 1 of 2: Age and data</h2>
      <div className="space-y-2 text-sm">
        <Retention />
        <Link className="underline" href="/retention">
          Retention notice
        </Link>
      </div>
      {box("adult", "I confirm I am 18 years old or older.")}
      {box(
        "consent",
        "I agree that my questions, uploaded exam scripts, voice audio and generated documents are stored to run the service, as described above.",
      )}
      <button>Continue</button>
    </form>
  );
}
