import { expect, test, type Page, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import { signup } from "./account";

// Server actions on /worksheet are same-origin POSTs; their body is the
// encoded argument list, so a PDF status poll carries "pdf" as its first value.
async function actions(page: Page) {
  const bodies: string[] = [];
  const held: Route[] = [];
  let hold: ((body: string) => boolean) | undefined;
  let dropping = 0;
  await page.route("**/worksheet", (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    const body = request.postData() ?? "";
    bodies.push(body);
    if (dropping > 0 && body.startsWith('["pdf"')) {
      dropping--;
      return route.abort();
    }
    if (hold?.(body)) {
      hold = undefined;
      held.push(route);
      return;
    }
    return route.continue();
  });
  return {
    bodies,
    holdNext(match: (body: string) => boolean) {
      hold = match;
    },
    // Drops the next PDF status reads in transit.
    dropPdfReads(count: number) {
      dropping = count;
    },
    held: async () => {
      await expect.poll(() => held.length).toBeGreaterThan(0);
      return held.shift()!;
    },
  };
}

async function openForm(page: Page) {
  await signup(page);
  await page.goto("/worksheet");
  await expect(
    page.getByRole("button", { name: "Request worksheet" }),
  ).toBeEnabled();
}

test("invalid requests show inline errors and send nothing", async ({
  page,
}) => {
  await openForm(page);
  const calls = await actions(page);
  const topic = page.getByLabel("Topic");
  const count = page.getByLabel("Number of questions");
  await topic.fill("   ");
  await count.fill("0");
  await page.getByRole("button", { name: "Request worksheet" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Fix the marked fields to request a worksheet.",
  );
  await expect(topic).toBeFocused();
  await expect(topic).toHaveAttribute("aria-invalid", "true");
  await expect(topic).toHaveAccessibleDescription(
    "Enter a topic, for example optics.",
  );
  await expect(count).toHaveAttribute("aria-invalid", "true");
  await expect(count).toHaveAccessibleDescription(
    "Enter a whole number from 1 to 50.",
  );
  await topic.fill("Optics");
  await count.fill("51");
  await page.getByRole("button", { name: "Request worksheet" }).click();
  await expect(count).toBeFocused();
  await expect(topic).toHaveAttribute("aria-invalid", "false");
  await expect(count).toHaveAccessibleDescription(
    "Enter a whole number from 1 to 50.",
  );
  expect(calls.bodies).toHaveLength(0);
  await count.fill("2");
  await page.getByRole("button", { name: "Request worksheet" }).click();
  await expect(count).toHaveAccessibleDescription("From 1 to 50.");
  await expect(page.getByRole("listitem")).toHaveCount(2, { timeout: 30000 });
  expect(calls.bodies[0]).toContain('"Optics"');
});

test("progress shows each step and a failed PDF can be retried", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  const calls = await actions(page);
  await page.getByLabel("Topic").fill("Optics");
  await page.getByLabel("Number of questions").fill("2");
  calls.holdNext(() => true);
  await page.getByRole("button", { name: "Request worksheet" }).click();
  const status = page.getByRole("status");
  const bar = page.getByRole("progressbar", { name: "Worksheet progress" });
  await expect(status).toHaveText(
    "Step 1 of 2: Waiting to write your questions…",
  );
  await expect(bar).toHaveAttribute(
    "aria-valuetext",
    "Step 1 of 2: Waiting to write your questions…",
  );
  await expect(
    page.getByRole("button", { name: "Request worksheet" }),
  ).toBeDisabled();
  calls.holdNext((body) => body.startsWith('["pdf"'));
  await (await calls.held()).continue();

  const poll = await calls.held();
  await expect(status).toHaveText(/^Step 2 of 2: /);
  await expect(bar).toHaveAttribute("aria-valuetext", /^Step 2 of 2: /);
  await expect(page.getByRole("listitem")).toHaveCount(2);
  // The first read and its three automatic retries all fail.
  calls.dropPdfReads(3);
  await poll.abort();
  await expect(status).toHaveText(
    "Step 2 of 2: Connection interrupted. Trying again (1 of 3)…",
  );

  // The retries wait 1, 2 and 4 seconds before the export gives up.
  await expect(status).toHaveText(
    "The PDF could not be made. Your questions are still available below. Select Retry PDF to try again.",
    { timeout: 15000 },
  );
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(
    page.getByRole("link", { name: "Download worksheet PDF" }),
  ).toHaveCount(0);
  const retry = page.getByRole("button", { name: "Retry PDF" });
  await expect(
    page.getByRole("button", { name: "Request worksheet" }),
  ).toBeEnabled();

  await retry.click();
  const link = page.getByRole("link", { name: "Download worksheet PDF" });
  await expect(link).toBeVisible({ timeout: 90000 });
  await expect(link).toBeFocused();
  await expect(status).toHaveText("Worksheet ready.");
  await expect(retry).toHaveCount(0);
  const download = page.waitForEvent("download");
  await link.click();
  const file = await download;
  const parser = new PDFParse({ data: await readFile(await file.path()) });
  try {
    expect((await parser.getText()).text.replace(/\s+/g, " ")).toMatch(
      /Optics.*focal length 1 cm.*focal length 2 cm/,
    );
  } finally {
    await parser.destroy();
  }
});

async function requestTwo(page: Page) {
  await page.getByLabel("Topic").fill("Optics");
  await page.getByLabel("Number of questions").fill("2");
  await page.getByRole("button", { name: "Request worksheet" }).click();
}

test("a dropped PDF status read is retried without asking the student", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  const calls = await actions(page);
  calls.dropPdfReads(1);
  await requestTwo(page);
  const status = page.getByRole("status");
  await expect(status).toHaveText(
    "Step 2 of 2: Connection interrupted. Trying again (1 of 3)…",
    { timeout: 30000 },
  );
  const link = page.getByRole("link", { name: "Download worksheet PDF" });
  await expect(link).toBeVisible({ timeout: 90000 });
  await expect(link).toBeFocused();
  await expect(status).toHaveText("Worksheet ready.");
  await expect(page.getByRole("button", { name: "Retry PDF" })).toHaveCount(0);
  expect(
    calls.bodies.filter((body) => body.startsWith('["pdf"')).length,
  ).toBeGreaterThan(1);
});

test("each question is its own card and printing keeps only the sheet", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  await requestTwo(page);
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(2, { timeout: 30000 });
  await expect(page.getByRole("article", { name: "Question 2" })).toContainText(
    "focal length 2 cm",
  );
  await expect(page.getByText("2 questions", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Answer key" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("link", { name: "Download worksheet PDF" }),
  ).toBeVisible({ timeout: 90000 });
  await expect(
    page.getByRole("button", { name: "Print worksheet" }),
  ).toBeVisible();

  await page.emulateMedia({ media: "print" });
  for (const hidden of [
    page.locator("form"),
    page.getByRole("navigation", { name: "Study" }),
    page.getByRole("link", { name: "Download worksheet PDF" }),
    page.getByRole("button", { name: "Print worksheet" }),
    page.getByRole("heading", { name: "Practice worksheet" }),
    page.locator("main.worksheet details").first(),
  ])
    await expect(hidden).toBeHidden();
  await expect(cards).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Optics" })).toBeVisible();
  const key = page.getByRole("region", { name: "Answer key" });
  await expect(key).toBeVisible();
  await expect(key).toContainText("4 cm behind the lens");
  expect(await key.evaluate((node) => getComputedStyle(node).breakBefore)).toBe(
    "page",
  );
  expect(
    await cards.first().evaluate((node) => getComputedStyle(node).breakInside),
  ).toBe("avoid");
  const [ink, paper] = await page.evaluate(() => [
    getComputedStyle(document.querySelector(".sheet")!).color,
    getComputedStyle(document.body).backgroundColor,
  ]);
  expect(ink).toBe("rgb(0, 0, 0)");
  expect(paper).toBe("rgb(255, 255, 255)");
});

test("a failed new request rolls back to the previous worksheet and its PDF", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  const calls = await actions(page);
  await requestTwo(page);
  const link = page.getByRole("link", { name: "Download worksheet PDF" });
  await expect(link).toBeVisible({ timeout: 90000 });
  const items = page.getByRole("listitem");
  await expect(items).toHaveCount(2);

  // The new request clears the sheet at once, before the backend answers.
  await page.getByLabel("Topic").fill("Waves");
  calls.holdNext((body) => body.startsWith('["Waves"'));
  await page.getByRole("button", { name: "Request worksheet" }).click();
  const held = await calls.held();
  await expect(items).toHaveCount(0);
  await expect(link).toHaveCount(0);
  await held.abort();

  await expect(page.getByRole("status")).toHaveText(
    "Could not create the worksheet. Check your topic and try again. Your previous worksheet is still shown below.",
  );
  await expect(items).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Optics" })).toBeVisible();
  // Focus returns to the topic the message asks the student to check.
  await expect(page.getByLabel("Topic")).toBeFocused();
  const download = page.waitForEvent("download");
  await link.click();
  const parser = new PDFParse({
    data: await readFile(await (await download).path()),
  });
  try {
    expect((await parser.getText()).text).toMatch(/Optics/);
  } finally {
    await parser.destroy();
  }
});

test("keyboard drives the worksheet: focus follows each step and arrows move between questions", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  const calls = await actions(page);
  await page.getByLabel("Topic").fill("Optics");
  await page.getByLabel("Number of questions").fill("2");
  const request = page.getByRole("button", { name: "Request worksheet" });
  await request.focus();
  calls.holdNext((body) => body.startsWith('["pdf"'));
  await page.keyboard.press("Enter");
  // While busy the button stays focusable, so focus is not dropped, and a
  // second Enter sends nothing.
  await expect(request).toHaveAttribute("aria-disabled", "true");
  await expect(request).toBeFocused();
  await page.keyboard.press("Enter");
  const poll = await calls.held();
  expect(calls.bodies.filter((b) => b.startsWith('["Optics"'))).toHaveLength(1);

  // The question cards are one tab stop; the arrows move between them.
  const first = page.getByRole("article", { name: "Question 1" });
  const second = page.getByRole("article", { name: "Question 2" });
  await expect(first).toHaveAccessibleDescription(
    "Use the Up and Down arrow keys to move between questions, Home and End for the first and last.",
  );
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Print worksheet" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await expect(second).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("tabindex", "0");
  await expect(first).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await page.keyboard.press("End");
  await expect(second).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(first).toBeFocused();
  // Shift+Tab leaves the cards in one step.
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("button", { name: "Print worksheet" }),
  ).toBeFocused();

  // A failed PDF moves focus to Retry PDF.
  calls.dropPdfReads(3);
  await poll.abort();
  const retry = page.getByRole("button", { name: "Retry PDF" });
  await expect(retry).toBeFocused({ timeout: 15000 });
  // Retry PDF disappears while the PDF renders; the current question keeps
  // focus, then the download link takes it.
  await page.keyboard.press("Enter");
  await expect(retry).toHaveCount(0);
  await expect(first).toBeFocused();
  const link = page.getByRole("link", { name: "Download worksheet PDF" });
  await expect(link).toBeFocused({ timeout: 90000 });
  await expect(page.getByRole("status")).toHaveText("Worksheet ready.");
});
