// Inline checks for the email and password forms, matching the request schema
// that /v1/auth/register, /v1/auth/login and /v1/account/restore share in
// contracts/openapi.json. Input this rejects is input the backend answers with
// 400 BAD_REQUEST, or 422 for a missing age confirmation, so the form names the
// field instead of sending a request that can only fail.

export const EMAIL_MAX = 254;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

// The `email` format from ajv-formats in its default full mode, which the
// backend's Fastify validator applies.
const EMAIL =
  /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

export const CREDENTIAL_MESSAGES = {
  emailMissing: "Enter your email address.",
  emailFormat: "Enter a valid email address, for example name@example.org.",
  emailLength: `Shorten the email to ${EMAIL_MAX} characters or fewer.`,
  passwordMissing: "Enter your password.",
  passwordLength: `Enter a password of ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`,
  adult: "Confirm you are 18 or older to register.",
} as const;

export type CredentialField = "email" | "password" | "adult";
export type CredentialErrors = Partial<Record<CredentialField, string>>;

/** Field order on the page, used to pick the field that takes focus. */
export const CREDENTIAL_FIELDS: CredentialField[] = [
  "email",
  "password",
  "adult",
];

// JSON Schema lengths count code points, not UTF-16 units.
const length = (value: string) => Array.from(value).length;

/**
 * The password check alone, for the account deletion dialog, which confirms
 * the signed-in email's password through /v1/auth/login. Undefined when valid.
 */
export function passwordError(password: string) {
  const size = length(password);
  if (!size) return CREDENTIAL_MESSAGES.passwordMissing;
  if (size < PASSWORD_MIN || size > PASSWORD_MAX)
    return CREDENTIAL_MESSAGES.passwordLength;
}

/**
 * Checks the values as the form sends them: the email is trimmed and the
 * password is not. `adult` is only checked when registering.
 */
export function validateCredentials(input: {
  email: string;
  password: string;
  register?: boolean;
  adult?: boolean;
}): CredentialErrors {
  const errors: CredentialErrors = {};
  const email = input.email.trim();
  if (!email) errors.email = CREDENTIAL_MESSAGES.emailMissing;
  else if (length(email) > EMAIL_MAX)
    errors.email = CREDENTIAL_MESSAGES.emailLength;
  else if (!EMAIL.test(email)) errors.email = CREDENTIAL_MESSAGES.emailFormat;
  const password = passwordError(input.password);
  if (password) errors.password = password;
  if (input.register && !input.adult) errors.adult = CREDENTIAL_MESSAGES.adult;
  return errors;
}

/** The first invalid field in page order, or undefined when all pass. */
export function firstInvalid(errors: CredentialErrors) {
  return CREDENTIAL_FIELDS.find((field) => errors[field]);
}
