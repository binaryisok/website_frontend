import { test, expect } from "@playwright/test";
import { signup } from "./account";

test("questions sent offline are queued, then sent in order on reconnect", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signup(page);
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/tutor/stream"))
      sent.push(request.postDataJSON().turn.text);
  });
  const question = page.getByLabel("Your question");
  const status = page.getByRole("status");
  async function ask(text: string) {
    await question.fill(text);
    await page.getByRole("button", { name: "Send" }).click();
  }

  await context.setOffline(true);
  const card = page.locator('[data-state="offline"]');
  await expect(
    card.getByRole("heading", { name: "You are offline", level: 2 }),
  ).toBeVisible();
  await ask("Explain acceleration");
  await expect(status).toContainText(
    "Your question is queued and will be sent when you reconnect.",
  );
  await expect(question).toHaveValue("");
  await ask("Explain momentum");
  await ask("Explain gravity");
  await expect(status).toContainText("3 questions are queued");
  await ask("Explain momentum");
  await expect(status).toContainText("That question is already queued.");
  // A repeat stays in the composer, so the student can change it.
  await expect(question).toHaveValue("Explain momentum");

  const queued = page.getByRole("list", { name: "Queued questions" });
  await expect(queued.getByRole("listitem")).toHaveText([
    /Explain acceleration/,
    /Explain momentum/,
    /Explain gravity/,
  ]);
  await page
    .getByRole("button", { name: "Remove queued question: Explain gravity" })
    .click();
  await expect(queued.getByRole("listitem")).toHaveCount(2);
  await expect(question).toBeFocused();
  // Nothing was sent and the conversation is still empty.
  await expect(page.getByRole("log")).toBeEmpty();
  expect(sent).toEqual([]);

  await context.setOffline(false);
  const log = page.getByRole("log");
  await expect(log).toContainText("Explain acceleration");
  await expect(log).toContainText("Explain momentum");
  await expect(page.locator('[data-state="sending-queue"]')).toHaveCount(0);
  await expect(page.locator('[data-state="offline"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
  expect(sent).toEqual(["Explain acceleration", "Explain momentum"]);
  expect(errors).toEqual([]);
});
