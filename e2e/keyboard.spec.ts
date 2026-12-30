import { test, expect, type Page } from "@playwright/test";
import { microphone, signup } from "./account";

// One keyboard focus stop: its accessible name, its focus ring and whether
// the ring is on screen and clear of the fixed study navigation.
type Stop = {
  id: string;
  name: string;
  ring: { style: string; width: number; color: string; behind: string };
  ringColor: string;
  visible: boolean;
  obscured: boolean;
};

function describe(page: Page): Promise<Stop | null> {
  return page.evaluate(() => {
    const node = document.activeElement as HTMLElement | null;
    if (!node || node === document.body || node === document.documentElement)
      return null;
    const w = window as unknown as { walkId?: number };
    node.dataset.walk ??= String((w.walkId = (w.walkId ?? 0) + 1));
    let name = node.getAttribute("aria-label");
    if (!name && node instanceof HTMLInputElement)
      name = node.labels?.[0]?.textContent ?? node.type;
    name = (name ?? node.textContent ?? node.tagName).replace(/\s+/g, " ");
    // The ring is drawn outside the element, over the first painted ancestor.
    let behind = "rgba(0, 0, 0, 0)";
    for (let el = node.parentElement; el; el = el.parentElement) {
      const bg = getComputedStyle(el).backgroundColor;
      if (!/rgba\(.*, 0\)$|transparent/.test(bg)) {
        behind = bg;
        break;
      }
    }
    const style = getComputedStyle(node);
    const width = parseFloat(style.outlineWidth);
    const reach = width + parseFloat(style.outlineOffset);
    const box = node.getBoundingClientRect();
    const ring = {
      top: box.top - reach,
      bottom: box.bottom + reach,
    };
    const nav = document.querySelector('nav[aria-label="Study"]')!;
    const bar = nav.getBoundingClientRect();
    return {
      id: node.dataset.walk,
      name: name.trim(),
      ring: {
        style: style.outlineStyle,
        width,
        color: style.outlineColor,
        behind,
      },
      ringColor: getComputedStyle(document.documentElement)
        .getPropertyValue("--color-focus-ring")
        .trim(),
      visible: ring.top >= 0 && ring.bottom <= innerHeight,
      obscured: !nav.contains(node) && ring.bottom > bar.top,
    };
  });
}

// Press `key` until focus comes back to an element it already visited. A
// keyboard trap shows up as a cycle that misses the controls outside it.
async function cycle(page: Page, key: "Tab" | "Shift+Tab") {
  const stops: Stop[] = [];
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press(key);
    const stop = await describe(page);
    if (!stop) continue;
    const seen = stops.findIndex((s) => s.id === stop.id);
    if (seen !== -1) {
      const loop = stops.slice(seen);
      // Start the cycle at the first control of the page in Tab order.
      const first = loop.findIndex((s) =>
        s.name.startsWith("Account settings"),
      );
      const ordered = [...loop.slice(first), ...loop.slice(0, first)];
      return key === "Tab"
        ? ordered
        : [ordered[0], ...ordered.slice(1).reverse()];
    }
    stops.push(stop);
  }
  throw new Error("Focus never returned to a visited control: keyboard trap");
}

function luminance(color: string) {
  const [r, g, b] = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function hex(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

const nav = ["Today", "Learn", "Tutor", "Practice", "Review"];
const privacy = "Voice privacy and recording limits";

// Walk the tutor both ways, check the order and every focus ring.
async function expectCycle(page: Page, expected: string[]) {
  const forward = await cycle(page, "Tab");
  expect(forward.map((s) => s.name)).toEqual(expected);
  for (const stop of forward) {
    expect(stop.ring.style, stop.name).toBe("solid");
    expect(stop.ring.width, stop.name).toBeGreaterThanOrEqual(2);
    expect(stop.ring.color, stop.name).toBe(hex(stop.ringColor));
    // WCAG 1.4.11: the ring needs 3:1 against what it is drawn over.
    expect(
      contrast(stop.ring.color, stop.ring.behind),
      stop.name + " ring contrast",
    ).toBeGreaterThanOrEqual(3);
    expect(stop.visible, stop.name + " ring on screen").toBe(true);
    expect(stop.obscured, stop.name + " hidden by the study bar").toBe(false);
  }
  const backward = await cycle(page, "Shift+Tab");
  expect(backward.map((s) => s.name)).toEqual(expected);
}

test.beforeEach(async ({ page }) => {
  // A short phone screen puts the composer behind the fixed study bar.
  await page.setViewportSize({ width: 390, height: 640 });
});

test("keyboard cycles through the idle tutor without a trap", async ({
  page,
}) => {
  const email = await signup(page);
  const prompts = await page
    .locator("details")
    .first()
    .getByRole("button")
    .allTextContents();
  expect(prompts.length).toBeGreaterThan(0);
  await expectCycle(page, [
    "Account settings, " + email,
    "Sign out",
    "PYQ practice",
    "Create worksheet",
    "Evaluate worksheet",
    "Practice questions",
    ...prompts.map((p) => p.replace(/\s+/g, " ").trim()),
    "Your question",
    "Dictate",
    "Record voice",
    "Read aloud",
    privacy,
    ...nav,
  ]);
});

test("keyboard reaches the conversation, recording and reply audio controls", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "speechSynthesis", {
      value: { speak() {}, pause() {}, resume() {}, cancel() {} },
    }),
  );
  await microphone(page);
  const email = await signup(page);
  const head = [
    "Account settings, " + email,
    "Sign out",
    "Conversation",
    "PYQ practice",
    "Create worksheet",
    "Evaluate worksheet",
    "Export Markdown",
    "Export PDF",
    "Practice questions",
    "Your question",
  ];
  await page.getByRole("checkbox", { name: "Read aloud" }).check();
  await page.getByLabel("Your question").fill("Explain acceleration");
  await page.keyboard.press("Enter");
  await expect(page.locator(".answer")).toHaveText("First step. Second step.");
  const audio = page.getByRole("group", { name: "Reply audio" });
  await expect(audio.getByRole("button")).toHaveCount(2);
  await expectCycle(page, [
    ...head,
    "Dictate",
    "Record voice",
    "Read aloud",
    "Pause audio",
    "Stop audio",
    privacy,
    ...nav,
  ]);
  await audio.getByRole("button", { name: "Stop audio" }).click();

  await page.getByRole("button", { name: "Record voice" }).click();
  await expect(
    page.getByRole("button", { name: "Send recording" }),
  ).toBeFocused();
  // Dictate is disabled while recording, so Tab skips it.
  await expectCycle(page, [
    ...head,
    "Send recording",
    "Discard recording",
    "Read aloud",
    privacy,
    ...nav,
  ]);
  await page.getByRole("button", { name: "Discard recording" }).click();
  await expect(
    page.getByRole("button", { name: "Record voice" }),
  ).toBeFocused();
});

test("keyboard reaches Stop answer and failed upload recovery", async ({
  page,
}) => {
  await microphone(page);
  const email = await signup(page);
  let release = () => {};
  await page.route("**/tutor/stream", async (route) => {
    const turn = route.request().postDataJSON().turn;
    if (turn.type === "text") {
      // Hold the text answer open so Stop answer stays on screen.
      await new Promise<void>((done) => (release = done));
      return route.abort().catch(() => {});
    }
    await route.fulfill({
      body:
        JSON.stringify({
          type: "failed",
          event_id: 1,
          client_message_id: turn.client_message_id,
        }) + "\n",
    });
  });
  await page.getByLabel("Your question").fill("Explain acceleration");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Stop answer" })).toBeVisible();
  // While writing, follow-ups hide and the voice controls are disabled.
  await expectCycle(page, [
    "Account settings, " + email,
    "Sign out",
    "Conversation",
    "Practice questions",
    "Your question",
    "Stop answer",
    privacy,
    ...nav,
  ]);
  await page.getByRole("button", { name: "Stop answer" }).click();
  release();

  await page.getByRole("button", { name: "Record voice" }).click();
  await page.waitForTimeout(1100);
  await page.getByRole("button", { name: "Send recording" }).click();
  const failed = page.getByRole("group", { name: "Failed recording" });
  await expect(
    failed.getByRole("button", { name: "Retry upload" }),
  ).toBeVisible();
  await expectCycle(page, [
    "Account settings, " + email,
    "Sign out",
    "Conversation",
    "PYQ practice",
    "Create worksheet",
    "Evaluate worksheet",
    "Export Markdown",
    "Export PDF",
    "Practice questions",
    "Your question",
    "Dictate",
    "Record voice",
    "Read aloud",
    privacy,
    "Retry upload",
    "Discard recording",
    ...nav,
  ]);
});

test("tutor and voice controls expose names that include their visible text", async ({
  page,
}) => {
  const email = await signup(page);
  const account = page.getByRole("link", { name: "Account settings" });
  await expect(account).toHaveAccessibleName("Account settings, " + email);
  await expect(account).toContainText(email);
  await expect(page.getByRole("log", { name: "Conversation" })).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Dictate" }),
  ).toHaveAccessibleDescription(
    /Dictation may send audio to your browser’s speech service/,
  );
  await expect(
    page.getByRole("button", { name: "Record voice" }),
  ).toHaveAccessibleDescription(/Record up to 60 seconds/);
  // The conversation is not a tab stop until it has something to scroll.
  await expect(page.getByRole("log")).not.toHaveAttribute("tabindex");
  // Every button and link in the tutor has a non-empty accessible name.
  const unnamed = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "main a, main button, main input, main summary",
      ),
    ]
      .filter((el) => {
        const node = el as HTMLElement;
        const label =
          node.getAttribute("aria-label") ??
          (node instanceof HTMLInputElement
            ? node.labels?.[0]?.textContent
            : node.textContent);
        return !label?.trim();
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(unnamed).toEqual([]);
});

test("Escape in the composer stops a streaming answer and returns focus to the question", async ({
  page,
}) => {
  await signup(page);
  const held: (() => void)[] = [];
  await page.route("**/tutor/stream", async (route) => {
    // Hold every answer open so it is still being written.
    await new Promise<void>((done) => held.push(done));
    return route.abort().catch(() => {});
  });
  const question = page.getByLabel("Your question");
  const stop = page.getByRole("button", { name: "Stop answer" });
  const answers = page.getByRole("log").locator(".answer");

  // From the question field.
  await question.fill("Explain acceleration");
  await page.keyboard.press("Enter");
  await expect(stop).toHaveAttribute("aria-keyshortcuts", "Escape");
  await question.focus();
  await page.keyboard.press("Escape");
  await expect(stop).toHaveCount(0);
  await expect(answers.last()).toContainText("Stopped");
  await expect(question).toBeFocused();

  // From Stop answer itself, which Send replaces.
  await question.fill("Explain momentum");
  await page.keyboard.press("Enter");
  await stop.focus();
  await page.keyboard.press("Escape");
  await expect(stop).toHaveCount(0);
  await expect(answers).toHaveCount(2);
  await expect(answers.last()).toContainText("Stopped");
  await expect(question).toBeFocused();

  // With no answer being written, Escape changes nothing.
  await question.fill("Draft");
  await page.keyboard.press("Escape");
  await expect(question).toHaveValue("Draft");
  await expect(answers).toHaveCount(2);
  for (const release of held) release();
});
