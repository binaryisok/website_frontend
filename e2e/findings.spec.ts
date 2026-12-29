import { test, expect, type Locator, type Page } from "@playwright/test";
import { microphone, signup } from "./account";

// Computed colours of `button` and of the primary tokens, read in the page.
function colours(button: Locator) {
  return button.evaluate((node) => {
    const probe = document.createElement("span");
    probe.style.background = "var(--color-primary)";
    probe.style.color = "var(--color-on-primary)";
    document.body.append(probe);
    const token = getComputedStyle(probe);
    const style = getComputedStyle(node);
    const result = {
      background: style.backgroundColor,
      color: style.color,
      primary: token.backgroundColor,
      onPrimary: token.color,
    };
    probe.remove();
    return result;
  });
}

async function keepsPrimaryOnHover(button: Locator) {
  await expect(button).toBeEnabled();
  await button.hover();
  const hovered = await colours(button);
  expect(hovered.background).toBe(hovered.primary);
  expect(hovered.color).toBe(hovered.onPrimary);
  expect(hovered.background).not.toBe(hovered.color);
}

async function ask(page: Page, question: string) {
  await page.getByLabel("Your question").fill(question);
  await page.getByRole("button", { name: "Send" }).click();
}

// F1: a hovered primary button keeps the primary background and its label.
test("F1: hovered primary buttons keep a readable label", async ({ page }) => {
  await page.goto("/auth");
  await keepsPrimaryOnHover(page.getByRole("button", { name: "Sign in" }));
  await page.getByText("Create an account").click();
  await keepsPrimaryOnHover(
    page.getByRole("button", { name: "Create account" }),
  );
  await signup(page);
  await page.getByLabel("Your question").fill("Explain acceleration");
  await keepsPrimaryOnHover(page.getByRole("button", { name: "Send" }));
  // Secondary buttons still change surface on hover.
  const dictate = page.getByRole("button", { name: "Dictate" });
  const before = (await colours(dictate)).background;
  await dictate.hover();
  expect((await colours(dictate)).background).not.toBe(before);
});

// F3: a failed voice turn reads as failed, not as stopped by the user.
test("F3: a failed voice turn shows its error and Not finished", async ({
  page,
}) => {
  await microphone(page);
  await signup(page);
  await page.route("**/tutor/stream", (route) =>
    route.fulfill({
      body:
        JSON.stringify({
          type: "failed",
          event_id: 1,
          client_message_id: route.request().postDataJSON().turn
            .client_message_id,
        }) + "\n",
    }),
  );
  await page.getByText("Record voice", { exact: true }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.waitForTimeout(1100);
  await page.getByRole("button", { name: "Send recording" }).click();
  const answer = page.locator(".answer");
  await expect(answer).toHaveAttribute("data-state", "error");
  await expect(answer).toContainText("Not finished");
  await expect(answer).toContainText("Voice provider failed.");
  await expect(answer).not.toContainText("Stopped");
  await expect(page.getByText("Retry upload")).toBeVisible();
});

// F4: the tutor offers the worksheet, PYQ and evaluation pages after a
// failed turn as well as before the first question.
test("F4: follow-up links stay available after a failed turn", async ({
  page,
}) => {
  await signup(page);
  const links = ["PYQ practice", "Create worksheet", "Evaluate worksheet"];
  for (const name of links)
    await expect(page.getByRole("link", { name })).toBeVisible();
  await page.route("**/tutor/stream", (route) =>
    route.fulfill({ status: 503 }),
  );
  await ask(page, "Explain acceleration");
  await expect(page.locator(".answer")).toHaveAttribute("data-state", "error");
  for (const name of links)
    await expect(page.getByRole("link", { name })).toBeVisible();
  await page.getByRole("link", { name: "Create worksheet" }).click();
  await expect(page).toHaveURL(/\/worksheet$/);
  await expect(page.getByLabel("Topic")).toBeVisible();
});
