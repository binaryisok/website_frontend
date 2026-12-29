import { test, expect, type Page, type Route } from "@playwright/test";
import { signup } from "./account";

// Hold the first tutor request until released; later requests reach the stack.
async function holdFirstTurn(page: Page) {
  const questions: string[] = [];
  const conversations: string[] = [];
  let held: Route | undefined;
  await page.route("**/tutor/stream", (route) => {
    const body = route.request().postDataJSON();
    questions.push(body.turn.text);
    conversations.push(body.conversation.id);
    if (held) return route.continue();
    held = route;
  });
  return {
    questions,
    conversations,
    release: () => held?.continue().catch(() => {}),
    discard: () => held?.abort().catch(() => {}),
  };
}

async function ask(page: Page, question: string) {
  await page.getByLabel("Your question").fill(question);
  await page.getByRole("button", { name: "Send" }).click();
}

test("empty state shows until the first question", async ({ page }) => {
  await signup(page);
  const empty = page.getByText("No questions yet.");
  await expect(empty).toBeVisible();
  await expect(page.getByRole("log")).toBeEmpty();
  await expect(page.getByText("Practice questions")).toBeVisible();
  await ask(page, "Explain acceleration");
  await expect(empty).toHaveCount(0);
  await expect(page.locator(".answer")).toHaveText("First step. Second step.");
});

test("loading state shows until the first answer text", async ({ page }) => {
  await signup(page);
  const turn = await holdFirstTurn(page);
  await ask(page, "Explain acceleration");
  const answer = page.locator(".answer");
  await expect(answer).toHaveAttribute("data-state", "loading");
  await expect(answer).toHaveAttribute("aria-busy", "true");
  await expect(answer).toContainText("Tutor is thinking…");
  await expect(page.getByRole("status")).toContainText(
    "Connecting to the tutor…",
  );
  await turn.release();
  await expect(answer).toHaveText("First step. Second step.");
  await expect(answer).toHaveAttribute("data-state", "complete");
});

test("slow-response state offers stop and retry", async ({ page }) => {
  await page.clock.install();
  await signup(page);
  const turn = await holdFirstTurn(page);
  await ask(page, "Explain acceleration");
  const answers = page.locator(".answer");
  await expect(answers).toHaveAttribute("data-state", "loading");
  await page.clock.fastForward(14000);
  await expect(
    page.getByRole("button", { name: "Stop and retry" }),
  ).toHaveCount(0);
  await page.clock.fastForward(1000);
  await expect(answers).toHaveAttribute("data-state", "slow");
  await expect(page.getByRole("status")).toContainText(
    "taking longer than usual",
  );
  await page.getByRole("button", { name: "Stop and retry" }).click();
  await expect(answers.first()).toContainText("Stopped");
  await expect(answers.last()).toHaveText("First step. Second step.");
  await expect(page.getByRole("status")).not.toContainText("longer than usual");
  await expect(page.getByLabel("Your question")).toBeFocused();
  expect(turn.questions).toEqual([
    "Explain acceleration",
    "Explain acceleration",
  ]);
  expect(new Set(turn.conversations).size).toBe(2);
  await turn.discard();
});

test("error state shows the failure and retries the question", async ({
  page,
}) => {
  await signup(page);
  let requests = 0;
  await page.route("**/tutor/stream", (route) =>
    requests++ ? route.continue() : route.fulfill({ status: 503 }),
  );
  await ask(page, "Explain acceleration");
  const answers = page.locator(".answer");
  await expect(answers).toHaveAttribute("data-state", "error");
  await expect(answers).toContainText("Not finished");
  await expect(answers).toContainText("Tutor unavailable. Please try again.");
  await expect(page.getByRole("status")).toContainText("Tutor unavailable");
  await page.getByRole("button", { name: "Retry question" }).click();
  await expect(answers.last()).toHaveText("First step. Second step.");
  await expect(answers.last()).toHaveAttribute("data-state", "complete");
  await expect(answers).toHaveCount(2);
  expect(requests).toBe(2);
});

test("session check failure can be retried", async ({ page }) => {
  await signup(page);
  let failures = 0;
  await page.route("**/tutor", (route) =>
    route.request().headers()["next-action"] && !failures++
      ? route.abort()
      : route.continue(),
  );
  await page.reload();
  await expect(page.getByRole("alert").getByText("Study service")).toHaveText(
    "Study service unavailable.",
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No questions yet.")).toBeVisible();
  expect(failures).toBe(2);
});
