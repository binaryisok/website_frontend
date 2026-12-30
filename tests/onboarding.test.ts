import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv from "ajv/dist/2020";
import addFormats from "ajv-formats";
import spec from "../contracts/openapi.json";
import { CREDENTIAL_MESSAGES } from "../lib/credentials";
import { friendlyError } from "../lib/errors";
import {
  ONBOARDING_FIELDS,
  ONBOARDING_MESSAGES,
  firstUnconfirmed,
  onboardingFromForm,
  validateOnboarding,
} from "../lib/onboarding";

const register = addFormats(new Ajv({ strict: false })).compile(
  spec.paths["/v1/auth/register"].post.requestBody.content["application/json"]
    .schema,
);

const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) data.set(name, value);
  return data;
};

test("registration needs both the age attestation and the data agreement", () => {
  assert.deepEqual(validateOnboarding({}), {
    adult: ONBOARDING_MESSAGES.adult,
    consent: ONBOARDING_MESSAGES.consent,
  });
  assert.deepEqual(validateOnboarding({ adult: true }), {
    consent: ONBOARDING_MESSAGES.consent,
  });
  assert.deepEqual(validateOnboarding({ consent: true }), {
    adult: ONBOARDING_MESSAGES.adult,
  });
  assert.deepEqual(validateOnboarding({ adult: true, consent: true }), {});
});

test("focus goes to the first unconfirmed box in page order", () => {
  assert.deepEqual(ONBOARDING_FIELDS, ["adult", "consent"]);
  assert.equal(firstUnconfirmed(validateOnboarding({})), "adult");
  assert.equal(
    firstUnconfirmed(validateOnboarding({ adult: true })),
    "consent",
  );
  assert.equal(
    firstUnconfirmed(validateOnboarding({ adult: true, consent: true })),
    undefined,
  );
});

test("submitted form data fails closed unless each box is exactly on", () => {
  assert.deepEqual(onboardingFromForm(form({})), {
    adult: false,
    consent: false,
  });
  assert.deepEqual(onboardingFromForm(form({ adult: "on", consent: "on" })), {
    adult: true,
    consent: true,
  });
  for (const value of ["", "off", "true", "1", "ON"])
    assert.deepEqual(
      validateOnboarding(
        onboardingFromForm(form({ adult: value, consent: value })),
      ),
      {
        adult: ONBOARDING_MESSAGES.adult,
        consent: ONBOARDING_MESSAGES.consent,
      },
      value,
    );
});

test("the age message matches the backend's 422 for a missing attestation", () => {
  assert.equal(ONBOARDING_MESSAGES.adult, CREDENTIAL_MESSAGES.adult);
  assert.equal(
    ONBOARDING_MESSAGES.adult,
    friendlyError("register", { response: { status: 422 } }),
  );
});

test("the register body the action sends matches the contract, and consent is not part of it", () => {
  const body = {
    email: "student@example.org",
    password: "x".repeat(12),
    age_attested: true,
    client_surface: "web",
  };
  assert.equal(register(body), true);
  // The pinned contract refuses unknown fields, so the agreement gates the
  // request in the frontend and is not sent.
  assert.equal(register({ ...body, consent: true }), false);
  assert.equal(register({ ...body, age_attested: false }), false);
  const action = readFileSync("app/auth/actions.ts", "utf8");
  assert.match(
    action,
    /age_attested: true, client_surface: "web"/,
    "the action attests for the web surface",
  );
  assert.ok(
    action.indexOf("validateOnboarding(") <
      action.indexOf('api.POST("/v1/auth/register"'),
    "the action checks onboarding before it registers",
  );
});
