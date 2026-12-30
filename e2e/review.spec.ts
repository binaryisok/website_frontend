import { test, expect, type Page } from "@playwright/test";
import { PDFParse } from "pdf-parse";
async function complete(page: Page) {
  await page.goto("/practice/physics");
  for (const [answer, next] of [
    ["10 m", "Next question"],
    ["4", "See results"],
  ]) {
    await page.getByLabel(answer, { exact: true }).check();
    await page.getByText("Check answer").click();
    await page.getByText(next).click();
  }
}
const physicsDeck = (page: Page, status: string) =>
  page.getByRole("button", { name: "Review Motion & energy, " + status });
test("saved results, interrupted retry, correction and deletion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await complete(page);
  await page.getByText("My review").click();
  await expect(
    page.getByRole("heading", { name: "1 question due · ~1 min" }),
  ).toBeVisible();
  await expect(physicsDeck(page, "1 due · 1 solved")).toBeVisible();
  // A deck retries its missed questions as multiple choice; Start review
  // opens the flashcard session (e2e/flashcards.spec.ts).
  await physicsDeck(page, "1 due · 1 solved").click();
  await page.getByLabel("20 m", { exact: true }).check();
  await page.getByText("Check answer").click();
  await page.reload();
  await expect(physicsDeck(page, "1 due · 1 solved")).toBeVisible();
  await physicsDeck(page, "1 due · 1 solved").click();
  await page.getByLabel("20 m", { exact: true }).check();
  await page.getByText("Check answer").click();
  await page.getByText("See results").click();
  await page.getByText("Back to review").click();
  await expect(
    page.getByRole("heading", { name: "All caught up" }),
  ).toBeVisible();
  const solved = page.getByRole("link", {
    name: "Practise Motion & energy, 2 solved · all correct",
  });
  await expect(solved).toHaveAttribute("href", "/practice/physics");
  page.once("dialog", (d) => d.dismiss());
  await page.getByText("Clear results").click();
  await expect(solved).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Clear results").click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Nothing to review yet" }),
  ).toBeVisible();
  await expect(page.getByText(/Complete a set/)).toBeVisible();
  await expect(page.getByText("Clear results")).toHaveCount(0);
});
test("review home follows the flashcards design with the existing tokens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 884 });
  await page.addInitScript(() => {
    localStorage.setItem("jee.practice.v1.physics", "[1,0]");
    localStorage.setItem("jee.practice.v1.chemistry", "[1,1]");
  });
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Review", exact: true }).click();
  await expect(page).toHaveURL(/\/review$/);
  await expect(
    page.getByRole("heading", { name: "Review", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Review", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "3 questions due · ~3 min" }),
  ).toBeVisible();
  await expect(
    page.getByText("2 new questions left in sets you have not started"),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Latest accuracy 25%" }),
  ).toBeVisible();
  await expect(page.getByText("1 of 4 correct")).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Latest accuracy" }),
  ).toHaveAttribute("aria-valuenow", "25");
  const decks = page
    .getByRole("region", { name: "Decks" })
    .getByRole("listitem");
  await expect(decks).toHaveCount(3);
  await expect(decks.nth(0)).toContainText("Physics1 dueMotion & energy");
  await expect(decks.nth(1)).toContainText("2 due · 0 solved");
  await expect(
    page.getByRole("link", {
      name: "Practise Roots & derivatives, 2 new questions",
    }),
  ).toHaveAttribute("href", "/practice/mathematics");

  // The design's colours resolve to the shared token variables.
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
    const hero = getComputedStyle(document.querySelector("main section")!);
    const start = getComputedStyle(
      [...document.querySelectorAll("button")].find(
        (b) => b.textContent === "Start review",
      )!,
    );
    const deck = getComputedStyle(document.querySelector(".deck")!);
    const chip = getComputedStyle(document.querySelector(".deck .chip")!);
    const bar = getComputedStyle(
      document.querySelector('[role="progressbar"] > div')!,
    );
    return {
      hero: hero.backgroundColor === color("--color-surface"),
      border: hero.borderTopColor === color("--color-border-strong"),
      start: start.backgroundColor === color("--color-primary"),
      label: start.color === color("--color-on-primary"),
      deck: deck.backgroundColor === color("--color-surface"),
      chip: chip.color === color("--color-primary"),
      bar: bar.backgroundColor === color("--color-secondary"),
    };
  });
  expect(styles).toEqual({
    hero: true,
    border: true,
    start: true,
    label: true,
    deck: true,
    chip: true,
    bar: true,
  });

  // The reference's app bar stays at the top on the page background while
  // the cards scroll under it.
  const bar = await page.evaluate(() => {
    const header = document.querySelector("main > header")!;
    const style = getComputedStyle(header);
    return {
      title: header.querySelector("h1")?.textContent,
      sticky: style.position === "sticky" && style.top === "0px",
      fill:
        style.backgroundColor ===
        getComputedStyle(document.body).backgroundColor,
    };
  });
  expect(bar).toEqual({ title: "Review", sticky: true, fill: true });
  await page.setViewportSize({ width: 390, height: 400 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(
    page.getByRole("heading", { name: "Review", level: 1 }),
  ).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 390, height: 884 });

  // Start review opens the flashcard session over every due question.
  await page.getByRole("button", { name: "Start review" }).click();
  await expect(page).toHaveURL(/\/review\/session$/);
  await expect(
    page.getByRole("progressbar", { name: "Review progress" }),
  ).toHaveAttribute("aria-valuemax", "3");
});
test("practice survives denied storage", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("denied");
      },
    }),
  );
  await complete(page);
  await expect(page.getByText(/Result not saved/)).toBeVisible();
  await page.getByText("My review").click();
  await expect(page.getByText(/Browser storage unavailable/)).toBeVisible();
  await page
    .getByRole("link", { name: "Practise Motion & energy, 2 new questions" })
    .click();
  await expect(page).toHaveURL(/\/practice\/physics$/);
});

test("the review home prints as paper and saves as a numbered PDF", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("jee.practice.v1.physics", "[1,0]");
    localStorage.setItem("jee.practice.v1.chemistry", "[1,1]");
  });
  await page.goto("/review");
  await expect(
    page.getByRole("heading", { name: "3 questions due · ~3 min" }),
  ).toBeVisible();

  await page.emulateMedia({ media: "print" });
  for (const hidden of [
    page.getByRole("navigation", { name: "Study" }),
    page.getByRole("button", { name: "Start review" }),
    page.getByRole("button", { name: "Clear results" }),
    page.getByRole("progressbar", { name: "Latest accuracy" }),
    page.getByText(/Only your latest completed set/),
    page.locator(".deck svg").first(),
  ])
    await expect(hidden).toBeHidden();
  await expect(
    page.getByRole("region", { name: "Decks" }).getByRole("listitem"),
  ).toHaveCount(3);
  await expect(page.getByText("1 of 4 correct")).toBeVisible();
  const paper = await page.evaluate(() => {
    const style = (selector: string) =>
      getComputedStyle(document.querySelector(selector)!);
    return {
      body: style("body").backgroundColor,
      header: style("main header").position,
      title: style("h1").color,
      deck: style(".deck").color,
      deckFill: style(".deck").backgroundColor,
      chip: style(".deck .chip").color,
      panel: style("main section.panel").backgroundColor,
      breakInside: style("main .deck").breakInside,
      item: style("main li").breakInside,
    };
  });
  expect(paper).toEqual({
    body: "rgb(255, 255, 255)",
    header: "static",
    title: "rgb(0, 0, 0)",
    deck: "rgb(0, 0, 0)",
    deckFill: "rgba(0, 0, 0, 0)",
    chip: "rgb(0, 0, 0)",
    panel: "rgba(0, 0, 0, 0)",
    breakInside: "auto",
    item: "avoid",
  });

  const parser = new PDFParse({ data: await page.pdf({ format: "A4" }) });
  try {
    const text = (await parser.getText()).text.replace(/\s+/g, " ");
    expect(text).toContain("3 questions due · ~3 min");
    expect(text).toContain("Motion & energy");
    expect(text).toContain("Page 1 of 1");
    expect(text).not.toContain("Start review");
    expect(text).not.toContain("Clear results");
  } finally {
    await parser.destroy();
  }
});
