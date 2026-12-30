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

// True for each CSS property of `selector` that resolves to its token variable.
async function tokens(
  page: Page,
  selector: string,
  expected: Record<string, string>,
) {
  return page.evaluate(
    ([selector, expected]) => {
      const root = getComputedStyle(document.documentElement);
      const style = getComputedStyle(document.querySelector(selector)!);
      const resolve = (name: string) => {
        const probe = document.createElement("i");
        probe.style.color = root.getPropertyValue(name);
        document.body.append(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return value;
      };
      return Object.fromEntries(
        Object.entries(expected).map(([property, name]) => [
          property,
          style.getPropertyValue(property) === resolve(name),
        ]),
      );
    },
    [selector, expected] as const,
  );
}
const allTrue = (map: Record<string, string>) =>
  Object.fromEntries(Object.keys(map).map((key) => [key, true]));

async function ask(page: Page, question: string) {
  await page.getByLabel("Your question").fill(question);
  await page.getByRole("button", { name: "Send" }).click();
}

test("empty state shows until the first question", async ({ page }) => {
  await signup(page);
  const empty = page.getByText("No questions yet.");
  await expect(empty).toBeVisible();
  await expect(page.getByRole("log")).toBeEmpty();
  // Stitch 02-tutor-chat: a titled message card on the token surface.
  const card = page.locator('[data-state="empty"]');
  await expect(
    card.getByRole("heading", { name: "Ask your first question", level: 2 }),
  ).toBeVisible();
  const surface = {
    "background-color": "--color-surface",
    "border-top-color": "--color-border-strong",
    color: "--color-text",
  };
  expect(await tokens(page, '[data-state="empty"]', surface)).toEqual(
    allTrue(surface),
  );
  await expect(card).toHaveCSS("border-top-left-radius", "10px");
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
  // The tutor accepts the first question, then reports that it failed.
  await page.route("**/tutor/stream", (route) =>
    requests++
      ? route.continue()
      : route.fulfill({
          body:
            JSON.stringify({
              type: "failed",
              event_id: 1,
              client_message_id: route.request().postDataJSON().turn
                .client_message_id,
            }) + "\n",
        }),
  );
  await ask(page, "Explain acceleration");
  const answers = page.locator(".answer");
  await expect(answers).toHaveAttribute("data-state", "error");
  await expect(answers).toContainText("Not finished");
  await expect(answers).toContainText(
    "The tutor could not finish this answer. Try again.",
  );
  await expect(page.getByRole("status")).toContainText(
    "The tutor could not finish this answer",
  );
  // The error sits on the error container tint beside a glyph.
  const row = answers.locator('[data-state="turn-error"]');
  await expect(row).toHaveText(
    "!The tutor could not finish this answer. Try again.",
  );
  await expect(row.locator('[data-glyph="error"]')).toBeVisible();
  const tint = {
    "background-color": "--color-error-container",
    color: "--color-error",
  };
  expect(await tokens(page, '[data-state="turn-error"]', tint)).toEqual(
    allTrue(tint),
  );
  await page.getByRole("button", { name: "Retry question" }).click();
  await expect(answers.last()).toHaveText("First step. Second step.");
  await expect(answers.last()).toHaveAttribute("data-state", "complete");
  await expect(answers).toHaveCount(2);
  expect(requests).toBe(2);
});

// Optimistic sending: the question shows at once and is rolled back, with the
// draft restored, when the tutor never accepts it.
test("a question the tutor never accepts is rolled back", async ({ page }) => {
  await signup(page);
  let requests = 0;
  let reject = () => {};
  await page.route("**/tutor/stream", async (route) => {
    if (++requests !== 2) return route.continue();
    await new Promise<void>((done) => (reject = done));
    await route.fulfill({ status: 503 });
  });
  const draft = page.getByLabel("Your question");
  const questions = page.getByRole("log").locator(".question");
  const answers = page.getByRole("log").locator(".answer");
  await ask(page, "Explain acceleration");
  await expect(answers).toHaveAttribute("data-state", "complete");
  await expect(questions).not.toHaveAttribute("data-sending", /.*/);

  await ask(page, "Explain momentum");
  await expect(questions.last()).toHaveText("Explain momentum");
  await expect(questions.last()).toHaveAttribute("data-sending", "true");
  await expect(answers.last()).toHaveAttribute("data-state", "loading");
  await expect(draft).toHaveValue("");
  reject();
  await expect(questions).toHaveCount(1);
  await expect(questions).toHaveText("Explain acceleration");
  await expect(answers).toHaveText("First step. Second step.");
  await expect(page.getByRole("log")).not.toContainText("Not finished");
  await expect(draft).toHaveValue("Explain momentum");
  const status = page.getByRole("status");
  await expect(status).toContainText(
    "The tutor is unavailable. Try again in a minute.",
  );
  await expect(status.locator("p.sr-only")).toHaveCount(0);

  await page.getByRole("button", { name: "Retry question" }).click();
  await expect(questions).toHaveCount(2);
  await expect(answers.last()).toHaveAttribute("data-state", "complete");
  await expect(questions.last()).toHaveText("Explain momentum");
  await expect(questions.last()).not.toHaveAttribute("data-sending", /.*/);
  expect(requests).toBe(3);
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
    "Study service unavailable",
  );
  await expect(
    page.getByRole("heading", { name: "Tutor", level: 1 }),
  ).toBeVisible();
  const card = page.locator('[data-state="session-error"]');
  await expect(card.getByText(/could not check your sign-in/)).toBeVisible();
  await expect(card.locator('[data-glyph="error"]')).toBeVisible();
  await expect(
    card.getByRole("link", { name: "Return to sign in" }),
  ).toHaveAttribute("href", "/auth");
  const styles = {
    "background-color": "--color-surface",
    "border-top-color": "--color-border-strong",
  };
  expect(await tokens(page, '[data-state="session-error"]', styles)).toEqual(
    allTrue(styles),
  );
  const primary = {
    "background-color": "--color-primary",
    color: "--color-on-primary",
  };
  expect(
    await tokens(page, '[data-state="session-error"] button', primary),
  ).toEqual(allTrue(primary));
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No questions yet.")).toBeVisible();
  expect(failures).toBe(2);
});
