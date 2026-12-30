// First-run onboarding: before a new account's email and password are asked
// for, the student confirms they are 18 or older and agrees to how their data
// is stored (docs/privacy-decisions.md, section 2). Registration fails closed:
// both boxes are checked here, again in the server action, and the backend
// refuses /v1/auth/register without `age_attested: true` with 422.
//
// The pinned contract has no consent field, so the agreement gates the
// request and is not sent. The age attestation is stored by the backend with
// its timestamp and client surface.

import { CREDENTIAL_MESSAGES } from "./credentials";

export const ONBOARDING_MESSAGES = {
  adult: CREDENTIAL_MESSAGES.adult,
  consent: "Confirm you agree to how your data is stored to register.",
} as const;

export type OnboardingField = keyof typeof ONBOARDING_MESSAGES;
export type OnboardingErrors = Partial<Record<OnboardingField, string>>;

/** Field order on the onboarding step, used to pick the field that takes focus. */
export const ONBOARDING_FIELDS: OnboardingField[] = ["adult", "consent"];

/** The two steps of a first-run registration, in order. */
export type OnboardingStep = "onboarding" | "credentials";

export function validateOnboarding(input: {
  adult?: boolean;
  consent?: boolean;
}): OnboardingErrors {
  const errors: OnboardingErrors = {};
  if (!input.adult) errors.adult = ONBOARDING_MESSAGES.adult;
  if (!input.consent) errors.consent = ONBOARDING_MESSAGES.consent;
  return errors;
}

/** The first unconfirmed box in page order, or undefined when both pass. */
export function firstUnconfirmed(errors: OnboardingErrors) {
  return ONBOARDING_FIELDS.find((field) => errors[field]);
}

/**
 * Reads the onboarding boxes from submitted form data. A checkbox is only
 * confirmed by the exact value "on"; anything else, or a missing field, fails.
 */
export function onboardingFromForm(form: { get(name: string): unknown }) {
  return {
    adult: form.get("adult") === "on",
    consent: form.get("consent") === "on",
  };
}
