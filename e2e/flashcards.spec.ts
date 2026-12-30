import { test, expect, type Page } from "@playwright/test";

// Physics misses its second question and chemistry misses both, so three
// flashcards are due: physics.1, chemistry.0 and chemistry.1.
const seed = (page: Page) =>
  page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("jee.practice.v1.physics", "[1,0]");
    localStorage.setItem("jee.practice.v1.chemistry", "[1,1]");
  });
const progress = (page: Page) =>
  page.getByRole("progressbar", { name: "Review progress" });
const grade = (page: Page, label: string) =>
  page.getByRole("button", { name: new RegExp("^" + label + ", next in ") });

test("Start review flips each missed question and grades it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 884 });
  await seed(page);
  await page.goto("/review");
  await page.getByRole("button", { name: "Start review" }).click();
  await expect(page).toHaveURL(/\/review\/session$/);
  await expect(page).toHaveTitle("Review session · JEE Practice");
  await expect(progress(page)).toHaveAttribute("aria-valuenow", "0");
  await expect(progress(page)).toHaveAttribute("aria-valuemax", "3");
  await expect(page.getByText("0 / 3")).toBeVisible();
  await expect(page.getByText("Physics · Motion & energy")).toBeVisible();
  const card = page.getByRole("article", { name: "Card 1 of 3" });
  await expect(card).toContainText("doubles its momentum");
  await expect(card.getByRole("heading", { name: "Answer" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Study" })).toHaveCount(0);

  // Space shows the answer, its worked solution and the source set.
  await page.keyboard.press("Space");
  await expect(card.getByRole("heading", { name: "Answer" })).toBeVisible();
  await expect(card.getByText("4", { exact: true })).toBeVisible();
  await expect(card.getByText(/K = p² \/ \(2m\)/)).toBeVisible();
  await expect(
    card.getByRole("link", { name: "Source: practice set Motion & energy" }),
  ).toHaveAttribute("href", "/practice/physics");
  await expect(card).toBeFocused();
  const buttons = page.locator("footer .row button");
  await expect(buttons).toHaveText(["Again<1m", "Hard6m", "Good1d", "Easy4d"]);
  await expect(grade(page, "Again")).toHaveAccessibleName(
    "Again, next in under a minute",
  );
  await expect(grade(page, "Good")).toHaveAttribute("aria-keyshortcuts", "3");

  // 1 is Again: the card goes to the back of the queue.
  await page.keyboard.press("1");
  await expect(page.getByText("Chemistry · Equilibrium & acids")).toBeVisible();
  await expect(page.getByText("0 / 3")).toBeVisible();
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(page.getByText("Towards NH₃")).toBeVisible();
  await grade(page, "Good").click();
  await expect(page.getByText("1 / 3")).toBeVisible();

  // Undo brings the card back with its answer shown and drops its schedule.
  await page.getByRole("button", { name: "Undo last grade" }).click();
  await expect(page.getByText("0 / 3")).toBeVisible();
  await expect(page.getByText("Towards NH₃")).toBeVisible();
  expect(
    await page.evaluate(() =>
      Object.keys(JSON.parse(localStorage.getItem("jee.review.v1")!)),
    ),
  ).toEqual(["physics.1"]);
  await page.keyboard.press("4");
  await page.keyboard.press("Space");
  await page.keyboard.press("2");
  await expect(page.getByText("Physics · Motion & energy")).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.press("3");

  await expect(
    page.getByRole("heading", { name: "Session complete" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "3 cards reviewed, 1 marked Again. Next card due in 6 minutes.",
    ),
  ).toBeVisible();
  const schedule = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("jee.review.v1")!),
  );
  expect(
    Object.fromEntries(
      Object.entries(schedule as Record<string, { interval: number }>).map(
        ([id, entry]) => [id, entry.interval],
      ),
    ),
  ).toEqual({
    "physics.1": 24 * 60 * 60_000,
    "chemistry.0": 4 * 24 * 60 * 60_000,
    "chemistry.1": 6 * 60_000,
  });

  // The review home counts the graded cards as scheduled, not due.
  await page.getByRole("link", { name: "Back to review" }).click();
  await expect(page).toHaveURL(/\/review$/);
  await expect(
    page.getByRole("heading", { name: "All caught up" }),
  ).toBeVisible();
  await expect(page.getByText("Next card due in 6 minutes.")).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Review Motion & energy, 1 solved · 1 scheduled",
    }),
  ).toBeVisible();
  await page.goto("/review/session");
  await expect(
    page.getByRole("heading", { name: "Nothing due right now" }),
  ).toBeVisible();
  await expect(page.getByText("Next card due in 6 minutes.")).toBeVisible();

  // Clearing results also clears the flashcard schedule.
  await page.goto("/review");
  page.once("dialog", (d) => d.accept());
  await page.getByText("Clear results").click();
  await expect(
    page.getByRole("heading", { name: "Nothing to review yet" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("jee.review.v1")),
  ).toBeNull();
});

test("a reload keeps graded cards and resumes with the rest", async ({
  page,
}) => {
  await seed(page);
  await page.goto("/review/session");
  await expect(page.getByRole("button", { name: "Show answer" })).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.press("3");
  await expect(page.getByText("1 / 3")).toBeVisible();
  await page.reload();
  await expect(page.getByText("0 / 2")).toBeVisible();
  await expect(page.getByText("Chemistry · Equilibrium & acids")).toBeVisible();
});

test("keys typed in the command palette do not grade", async ({ page }) => {
  await seed(page);
  await page.goto("/review/session");
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.type("1 3");
  await page.keyboard.press("Escape");
  await expect(page.getByText("0 / 3")).toBeVisible();
  await expect(grade(page, "Good")).toBeVisible();
});

test("the session follows the Stitch flashcard with the existing tokens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 884 });
  await seed(page);
  await page.goto("/review/session");
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(grade(page, "Easy")).toBeVisible();
  const styles = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const color = (name: string) => {
      const probe = document.createElement("i");
      probe.style.color = root.getPropertyValue(name);
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const style = (selector: string) =>
      getComputedStyle(document.querySelector(selector)!);
    const [again, hard, good, easy] = [
      ...document.querySelectorAll("footer .row button"),
    ].map((b) => getComputedStyle(b));
    const card = style(".flashcard");
    return {
      card: card.backgroundColor === color("--color-surface"),
      border: card.borderTopColor === color("--color-border-strong"),
      radius: card.borderTopLeftRadius,
      answer:
        style(".flashcard h2 + p.text-headline").color ===
        color("--color-text"),
      label:
        [...document.querySelectorAll(".flashcard h2")].at(-1)!.textContent +
        ":" +
        (getComputedStyle(
          [...document.querySelectorAll(".flashcard h2")].at(-1)!,
        ).color ===
          color("--color-secondary")),
      bar:
        style('[role="progressbar"] > div').backgroundColor ===
        color("--color-secondary"),
      again: again.color === color("--color-error"),
      hard: hard.color === color("--color-warning"),
      good:
        good.backgroundColor === color("--color-primary") &&
        good.color === color("--color-on-primary"),
      easy: easy.color === color("--color-success"),
      outline: again.backgroundColor === color("--color-surface"),
      animation: card.animationName + " " + card.animationDuration,
      width: document.documentElement.scrollWidth <= 390,
    };
  });
  expect(styles).toEqual({
    card: true,
    border: true,
    radius: "14px",
    answer: true,
    label: "Answer:true",
    bar: true,
    again: true,
    hard: true,
    good: true,
    easy: true,
    outline: true,
    animation: "flip 0.36s",
    width: true,
  });
  // The grade buttons sit at the bottom of the screen, in thumb reach.
  const box = await grade(page, "Good").boundingBox();
  expect(box!.y + box!.height).toBeGreaterThan(884 - 40);
});

test("reduced motion turns the flip into a crossfade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seed(page);
  await page.goto("/review/session");
  await page.getByRole("button", { name: "Show answer" }).click();
  const card = page.locator(".flashcard");
  await expect(card).toHaveCSS("animation-name", "fade-in");
  await expect(card).toHaveCSS("animation-duration", "0.12s");
});

test("the session explains empty and unavailable storage", async ({ page }) => {
  await page.goto("/review/session");
  await expect(
    page.getByRole("heading", { name: "Nothing due right now" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Questions you miss in a practice set come back here as cards.",
    ),
  ).toBeVisible();
  await expect(progress(page)).toHaveCount(0);

  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("denied");
      },
    }),
  );
  await page.reload();
  await expect(page.locator("main [role=alert]")).toHaveText(
    "Browser storage unavailable. Practice is still available.",
  );
  await expect(
    page.getByRole("link", { name: "Back to review" }),
  ).toHaveAttribute("href", "/review");
});

test("a grade that cannot be saved says so and the session goes on", async ({
  page,
}) => {
  await seed(page);
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === "jee.review.v1") throw Error("quota");
      setItem.call(this, key, value);
    };
  });
  await page.goto("/review/session");
  await expect(page.getByRole("button", { name: "Show answer" })).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.press("3");
  await expect(page.locator("main [role=alert]")).toHaveText(
    "Grade not saved. Browser storage is unavailable, so the card comes back next session.",
  );
  await expect(page.getByText("1 / 3")).toBeVisible();
});
