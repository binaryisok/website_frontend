import test from "node:test";
import assert from "node:assert/strict";
import Ajv from "ajv/dist/2020";
import addFormats from "ajv-formats";
import spec from "../contracts/openapi.json";
import {
  CREDENTIAL_MESSAGES,
  EMAIL_MAX,
  PASSWORD_MAX,
  PASSWORD_MIN,
  firstInvalid,
  passwordError,
  validateCredentials,
} from "../lib/credentials";
import { friendlyError } from "../lib/errors";

const ajv = addFormats(new Ajv({ strict: false }));
const body = (path: "/v1/auth/login" | "/v1/auth/register") =>
  ajv.compile(
    spec.paths[path].post.requestBody.content["application/json"].schema,
  );
const login = body("/v1/auth/login");
const register = body("/v1/auth/register");
const restore = ajv.compile(
  spec.paths["/v1/account/restore"].post.requestBody.content["application/json"]
    .schema,
);

const local = (size: number) => "a".repeat(size - "@example.org".length);
const emails = [
  "",
  " ",
  "student@example.org",
  "  student@example.org ",
  "first.last+jee@mail.example.co.in",
  "student",
  "student@",
  "@example.org",
  "student@example",
  "student@@example.org",
  "stu dent@example.org",
  "student@-example.org",
  ".student@example.org",
  "student.@example.org",
  "stu\u0000dent@example.org",
  "étudiant@example.org",
  local(EMAIL_MAX) + "@example.org",
  local(EMAIL_MAX + 1) + "@example.org",
];
const passwords = [
  "",
  "x".repeat(PASSWORD_MIN - 1),
  "x".repeat(PASSWORD_MIN),
  "x".repeat(PASSWORD_MAX),
  "x".repeat(PASSWORD_MAX + 1),
  " ".repeat(PASSWORD_MIN),
  // 12 code points but 24 UTF-16 units, as JSON Schema counts code points.
  "😀".repeat(PASSWORD_MIN),
  "😀".repeat(PASSWORD_MAX + 1),
];

test("credential checks accept exactly what the auth request schemas accept", () => {
  for (const email of emails)
    for (const password of passwords) {
      const sent = { email: email.trim(), password };
      const errors = validateCredentials({ email, password });
      const label = JSON.stringify(sent);
      assert.equal(!errors.email && !errors.password, login(sent), label);
      assert.equal(login(sent), restore(sent), label);
      assert.equal(
        register({ ...sent, age_attested: true, client_surface: "web" }),
        login(sent),
        label,
      );
    }
});

test("each field gets its own message", () => {
  const valid = { email: "student@example.org", password: "x".repeat(12) };
  assert.deepEqual(validateCredentials(valid), {});
  assert.deepEqual(validateCredentials({ email: " ", password: "" }), {
    email: "Enter your email address.",
    password: "Enter your password.",
  });
  assert.equal(
    validateCredentials({ ...valid, email: "student@example" }).email,
    "Enter a valid email address, for example name@example.org.",
  );
  assert.equal(
    validateCredentials({
      ...valid,
      email: local(EMAIL_MAX + 1) + "@example.org",
    }).email,
    "Shorten the email to 254 characters or fewer.",
  );
  for (const password of ["short", "x".repeat(PASSWORD_MAX + 1)])
    assert.equal(
      validateCredentials({ ...valid, password }).password,
      "Enter a password of 12 to 128 characters.",
    );
});

test("the age confirmation is required only when registering", () => {
  const valid = { email: "student@example.org", password: "x".repeat(12) };
  assert.deepEqual(validateCredentials({ ...valid, register: true }), {
    adult: CREDENTIAL_MESSAGES.adult,
  });
  assert.deepEqual(
    validateCredentials({ ...valid, register: true, adult: true }),
    {},
  );
  assert.deepEqual(validateCredentials({ ...valid, adult: false }), {});
  // The schema refuses registration without attestation.
  assert.equal(
    register({ ...valid, age_attested: false, client_surface: "web" }),
    false,
  );
});

test("focus goes to the first invalid field in page order", () => {
  assert.equal(
    firstInvalid(
      validateCredentials({ email: "", password: "", register: true }),
    ),
    "email",
  );
  assert.equal(
    firstInvalid(
      validateCredentials({
        email: "student@example.org",
        password: "",
        register: true,
      }),
    ),
    "password",
  );
  assert.equal(
    firstInvalid(
      validateCredentials({
        email: "student@example.org",
        password: "x".repeat(12),
        register: true,
      }),
    ),
    "adult",
  );
  assert.equal(firstInvalid({}), undefined);
});

test("inline messages agree with the text shown for the backend error codes", () => {
  // 422 is the backend answer to a missing age attestation.
  assert.equal(
    CREDENTIAL_MESSAGES.adult,
    friendlyError("register", { response: { status: 422 } }),
  );
  // BAD_REQUEST on any credential action names the same limits.
  for (const action of ["register", "login", "restore"] as const) {
    const shown = friendlyError(action, {
      error: { code: "BAD_REQUEST" },
      response: { status: 400 },
    });
    assert.match(shown, /valid email/);
    assert.match(shown, new RegExp(`${PASSWORD_MIN} to ${PASSWORD_MAX}`));
    assert.match(
      CREDENTIAL_MESSAGES.passwordLength,
      new RegExp(`${PASSWORD_MIN} to ${PASSWORD_MAX}`),
    );
  }
  const schema =
    spec.paths["/v1/auth/login"].post.requestBody.content["application/json"]
      .schema.properties;
  assert.equal(schema.email.maxLength, EMAIL_MAX);
  assert.equal(schema.password.minLength, PASSWORD_MIN);
  assert.equal(schema.password.maxLength, PASSWORD_MAX);
});

// The deletion dialog confirms the signed-in email's password through
// /v1/auth/login, so its check must accept exactly the schema's passwords.
test("the deletion password check accepts exactly what the login schema accepts", () => {
  const email = "student@example.org";
  for (const password of passwords)
    assert.equal(
      passwordError(password) === undefined,
      login({ email, password }),
      JSON.stringify(password),
    );
  assert.equal(passwordError(""), CREDENTIAL_MESSAGES.passwordMissing);
  assert.equal(passwordError("short"), CREDENTIAL_MESSAGES.passwordLength);
  assert.equal(
    passwordError("x".repeat(PASSWORD_MAX + 1)),
    CREDENTIAL_MESSAGES.passwordLength,
  );
  // A blank password is what the backend refuses with BAD_REQUEST on delete.
  assert.equal(
    CREDENTIAL_MESSAGES.passwordMissing,
    friendlyError("delete", {
      error: { code: "BAD_REQUEST" },
      response: { status: 400 },
    }),
  );
});
