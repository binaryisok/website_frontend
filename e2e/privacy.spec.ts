import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { onboard } from "./account";
test("registration requires explicit confirmation and links to retention", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByText("Retention notice").click();
  await expect(page.getByText("What expires after 90 days")).toBeVisible();
  await page.goto("/auth");
  await page.getByText("Create an account").click();
  await expect(
    page.getByRole("link", { name: "Retention notice" }),
  ).toHaveAttribute("href", "/retention");
  // First run asks for the age attestation and the data agreement before
  // any credentials, and goes no further until both are checked.
  await expect(page.getByLabel("Email")).toHaveCount(0);
  const boxes = page.getByRole("checkbox");
  await expect(boxes).toHaveCount(2);
  await page.getByRole("button", { name: "Continue" }).click();
  for (const box of await boxes.all()) {
    await expect(box).toHaveJSProperty("checked", false);
    await expect(box).toHaveAttribute("aria-invalid", "true");
  }
  await expect(page.getByText("Confirm you are 18 or older")).toBeVisible();
  await expect(
    page.getByText("Confirm you agree to how your data is stored"),
  ).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveCount(0);
  await onboard(page);
  const submit = page.getByRole("button", { name: "Create account" });
  // Drop each confirmation from the form data, so the server action's own
  // check answers and no account is registered. The form clears its fields
  // after each submission, so they are filled every time.
  for (const [name, message] of [
    ["adult", "18 or older"],
    ["consent", "how your data is stored"],
  ]) {
    await page.getByLabel("Email").fill(randomUUID() + "@example.org");
    await page.getByLabel(/Password/).fill(randomUUID());
    const field = page.locator(`input[type=hidden][name=${name}]`);
    await field.evaluate((input: HTMLInputElement) => (input.value = ""));
    await submit.click();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      message,
    );
    await field.evaluate((input: HTMLInputElement) => (input.value = "on"));
  }
  await expect(page).toHaveURL(/\/auth$/);
});
test("export, delete, blocked sign-in and restore", async ({
  page,
  context,
}) => {
  const email = randomUUID() + "@example.org",
    password = randomUUID();
  async function fill() {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel(/Password/).fill(password);
  }
  async function download() {
    const file = page.waitForEvent("download");
    await page.getByRole("button", { name: /^Export (my )?data$/ }).click();
    const result = await file;
    expect(result.suggestedFilename()).toBe("account.json");
    const exported = await readFile(await result.path(), "utf8");
    const credentials = (await context.cookies()).filter((cookie) =>
      ["study-access", "study-refresh"].includes(cookie.name),
    );
    expect(credentials.some((cookie) => exported.includes(cookie.value))).toBe(
      false,
    );
    expect(
      /"(access_token|refresh_token|password_hash)"\s*:/.test(exported),
    ).toBe(false);
    const data = JSON.parse(exported);
    expect(data.account.email).toBe(email);
    return data.account;
  }
  await page.goto("/auth");
  await page.getByText("Create an account").click();
  await onboard(page);
  await fill();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.goto("/");
  await page.getByText("Account settings").click();
  expect((await download()).pending_deletion).toBe(false);
  await page.getByRole("button", { name: "Delete account" }).click();
  const confirm = page.getByRole("dialog");
  await confirm.getByLabel("Confirm password").fill(randomUUID());
  await confirm.getByRole("button", { name: "Confirm delete" }).click();
  await expect(confirm.getByRole("alert")).toBeVisible();
  await confirm.getByLabel("Confirm password").fill(password);
  await confirm.getByRole("button", { name: "Confirm delete" }).click();
  const blocked = page.getByText("Account scheduled for deletion");
  await expect(blocked).toBeVisible();
  expect(
    (await context.cookies()).some((c) =>
      ["study-access", "study-refresh"].includes(c.name),
    ),
  ).toBe(false);
  await page.reload();
  await expect(blocked).toBeVisible();
  await fill();
  const account = await download();
  expect(account.pending_deletion).toBe(true);
  const date = new Date(
    Date.parse(account.deletion_requested_at) + 30 * 86400000,
  );
  await expect(page.locator("time")).toHaveAttribute(
    "datetime",
    date.toISOString(),
  );
  await page.getByText("Use another account").click();
  await expect(blocked).toHaveCount(0);
  await context.clearCookies();
  await page.reload();
  await fill();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(blocked).toBeVisible();
  await fill();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.goto("/auth");
  await expect(blocked).toHaveCount(0);
});

test("the pinned registration API rejects missing and false attestation", async ({
  request,
}) => {
  for (const age_attested of [undefined, false]) {
    const result = await request.post(
      "http://127.0.0.1:3199/v1/auth/register",
      {
        data: {
          email: randomUUID() + "@example.org",
          password: randomUUID(),
          client_surface: "web",
          age_attested,
        },
      },
    );
    expect(result.status()).toBe(422);
  }
});
