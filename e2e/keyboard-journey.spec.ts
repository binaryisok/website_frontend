import { test, expect, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

// One student journey driven only by the keyboard: sign up, ask the tutor,
// open a worksheet from the tutor, step through its questions, wait for the
// PDF, go to Review through the command palette and grade a flashcard. The
// test never clicks or fills; it presses Tab until the next control has
// focus, so a control the keyboard cannot reach fails the journey.

// Physics misses its second question, so one flashcard is due.
const seed = (page: Page) =>
  page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("jee.practice.v1.physics", "[1,0]");
  });

const focused = (target: Locator) =>
  target.evaluate((el) => el === document.activeElement);

// Press Tab until `target` has focus, and check it shows a keyboard focus
// ring. Fails if Tab goes round the page without reaching it.
async function tabTo(page: Page, target: Locator, limit = 60) {
  await expect(target).toBeVisible();
  for (let i = 0; i < limit && !(await focused(target)); i++)
    await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
  expect(await target.evaluate((el) => el.matches(":focus-visible"))).toBe(
    true,
  );
}

test.beforeEach(async ({ page }) => {
  // A phone screen, where the fixed study bar can cover focused controls.
  await page.setViewportSize({ width: 390, height: 640 });
});

test("keyboard alone carries a student from sign-up through the tutor, a worksheet and a review", async ({
  page,
}) => {
  test.setTimeout(180000);
  await seed(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  // Sign up.
  await page.goto("/auth");
  await tabTo(page, page.getByRole("button", { name: "Create an account" }));
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Create account" }),
  ).toBeVisible();
  const adult = page.getByLabel(/I confirm I am 18/);
  await tabTo(page, adult);
  await page.keyboard.press("Space");
  await expect(adult).toBeChecked();
  const consent = page.getByLabel(/I agree that my questions/);
  await tabTo(page, consent);
  await page.keyboard.press("Space");
  await expect(consent).toBeChecked();
  await tabTo(page, page.getByRole("button", { name: "Continue" }));
  await page.keyboard.press("Enter");
  // Continue moves focus to the email field.
  await expect(page.getByLabel("Email")).toBeFocused();
  const email = randomUUID() + "@example.org";
  await page.keyboard.type(email);
  await tabTo(page, page.getByLabel(/Password/));
  await page.keyboard.type(randomUUID());
  await tabTo(page, page.getByRole("button", { name: "Create account" }));
  await page.keyboard.press("Enter");
  await expect(page.getByText(email)).toBeVisible();

  // Ask the tutor.
  await expect(page).toHaveURL(/\/tutor$/);
  const question = page.getByLabel("Your question");
  await tabTo(page, question);
  await page.keyboard.type("Explain acceleration");
  await page.keyboard.press("Enter");
  const answer = page.getByRole("log").locator('.answer[aria-busy="false"]');
  await expect(answer).toHaveText("First step. Second step.", {
    timeout: 45000,
  });
  await expect(question).toBeFocused();

  // Open a worksheet from the tutor and request two questions.
  await tabTo(page, page.getByRole("link", { name: "Create worksheet" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/worksheet$/);
  const request = page.getByRole("button", { name: "Request worksheet" });
  await expect(request).toBeEnabled();
  await tabTo(page, page.getByLabel("Topic"));
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Optics");
  await tabTo(page, page.getByLabel("Number of questions"));
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("2");
  await tabTo(page, request);
  await page.keyboard.press("Enter");

  // The arrows move between the question cards, one tab stop.
  const first = page.getByRole("article", { name: "Question 1" });
  const second = page.getByRole("article", { name: "Question 2" });
  await expect(second).toBeVisible({ timeout: 30000 });
  await tabTo(page, first);
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await expect(second).toContainText("focal length 2 cm");
  await page.keyboard.press("Home");
  await expect(first).toBeFocused();

  // When the PDF is ready, focus moves to its download link.
  const download = page.getByRole("link", { name: "Download worksheet PDF" });
  await expect(download).toBeFocused({ timeout: 90000 });
  await expect(download).toHaveAttribute("href", /.+/);

  // Go to Review through the command palette.
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  const pages = palette.getByRole("combobox", { name: "Go to page" });
  await expect(pages).toBeFocused();
  await page.keyboard.type("Review");
  await expect(palette.getByRole("option").first()).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(palette.getByRole("option").first()).toContainText("Review");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/review$/);
  await expect(palette).toBeHidden();

  // Start the review, show the answer with Space and grade it Good with 3.
  await tabTo(page, page.getByRole("button", { name: "Start review" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/review\/session$/);
  const card = page.getByRole("article", { name: "Card 1 of 1" });
  await expect(card).toContainText("doubles its momentum");
  await page.keyboard.press("Space");
  await expect(card.getByRole("heading", { name: "Answer" })).toBeVisible();
  await page.keyboard.press("3");
  await expect(
    page.getByRole("heading", { name: "Session complete" }),
  ).toBeVisible();
  await tabTo(page, page.getByRole("link", { name: "Back to review" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/review$/);
  await expect(
    page.getByRole("heading", { name: "All caught up" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
