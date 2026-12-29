import { test, expect } from "@playwright/test";

// The sign-in and registration fields are checked inline against the auth
// request schema, so nothing the backend would refuse with BAD_REQUEST is sent.
test("auth fields show inline messages and send nothing while invalid", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await page.goto("/auth");
  const email = page.getByLabel("Email");
  const password = page.getByLabel(/Password/);
  const submit = page.getByRole("button", { name: "Sign in" });
  await submit.click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription("Enter your email address.");
  await expect(password).toHaveAccessibleDescription("Enter your password.");

  await email.fill("student@example");
  await password.fill("short");
  await submit.click();
  await expect(email).toHaveAccessibleDescription(
    "Enter a valid email address, for example name@example.org.",
  );
  await expect(password).toHaveAccessibleDescription(
    "Enter a password of 12 to 128 characters.",
  );
  // Fixing a field clears its message without another submit.
  await email.fill("student@example.org");
  await expect(email).toHaveAttribute("aria-invalid", "false");
  await expect(page.getByText("Enter a valid email address")).toHaveCount(0);
  await submit.click();
  await expect(password).toBeFocused();
  await expect(password).toHaveAttribute("aria-invalid", "true");
  await password.fill("x".repeat(12));
  await expect(password).toHaveAttribute("aria-invalid", "false");

  // Registration also checks the age box, after the other fields.
  await page.getByText("Create an account").click();
  await page.getByRole("button", { name: "Create account" }).click();
  const adult = page.getByLabel(/I confirm I am 18/);
  await expect(adult).toBeFocused();
  await expect(adult).toHaveAccessibleDescription(
    "Confirm you are 18 or older to register.",
  );
  expect(posts).toEqual([]);
  await expect(page).toHaveURL(/\/auth$/);
});
