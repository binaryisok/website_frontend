import { test, expect, type Page } from "@playwright/test";
import { microphone, signup } from "./account";

// Accessible name of the focused element, or "body" when focus was dropped.
function focused(page: Page) {
  return page.evaluate(() => {
    const node = document.activeElement as HTMLElement | null;
    if (!node || node === document.body) return "body";
    const label = node.getAttribute("aria-label");
    if (label) return label;
    if (node instanceof HTMLInputElement)
      return node.labels?.[0]?.textContent?.trim() ?? node.type;
    return node.textContent?.trim() ?? node.tagName;
  });
}

test("tutor controls follow visual order with labelled voice controls", async ({
  page,
}) => {
  await microphone(page);
  await signup(page);
  await expect(page.getByRole("form", { name: "Ask the tutor" })).toBeVisible();
  const recording = page.getByRole("group", { name: "Voice recording" });
  const record = recording.getByRole("button", { name: "Record voice" });
  await expect(record).toHaveAccessibleDescription(/Record up to 60 seconds/);
  await expect(
    page.getByRole("checkbox", { name: "Read aloud" }),
  ).toBeVisible();

  await page.getByLabel("Your question").focus();
  const order: string[] = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    order.push(await focused(page));
  }
  // Send is disabled until there is a draft, so Tab skips it.
  expect(order).toEqual([
    "Dictate",
    "Record voice",
    "Read aloud",
    "Voice privacy and recording limits",
  ]);

  await record.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("Recording started");
  await expect(
    page.getByRole("progressbar", { name: "Recording time" }),
  ).toBeVisible();
  expect(await focused(page)).toBe("Send recording");
  await page.keyboard.press("Tab");
  expect(await focused(page)).toBe("Discard recording");
  await page.keyboard.press("Enter");
  await expect(record).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(
    recording.getByRole("button", { name: "Send recording" }),
  ).toBeFocused();
  await page.waitForTimeout(1100);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log")).toContainText("Voice answer");
  await expect(page.locator(".answer")).toHaveAttribute("aria-busy", "false");
  // Focus moves to Stop answer, then to the question field when it finishes.
  expect(await focused(page)).toBe("Your question");
});

test("playback controls keep keyboard focus and expose their state", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "speechSynthesis", {
      value: { speak() {}, pause() {}, resume() {}, cancel() {} },
    }),
  );
  await signup(page);
  await page.getByRole("checkbox", { name: "Read aloud" }).check();
  await page.getByLabel("Your question").fill("Explain acceleration");
  await page.keyboard.press("Enter");
  const audio = page.getByRole("group", { name: "Reply audio" });
  const pause = audio.getByRole("button", { name: "Pause audio" });
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(
    audio.getByRole("button", { name: "Resume audio" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await focused(page)).toBe("Stop audio");
  await page.keyboard.press("Enter");
  await expect(audio.getByRole("button")).toHaveCount(0);
  await expect(page.getByLabel("Your question")).toBeFocused();
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(
    "tutor motion honours prefers-reduced-motion: " + reducedMotion,
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await signup(page);
      const timing = await page.evaluate(() => {
        const button = document.querySelector<HTMLElement>(
          '[data-focus="record"]',
        )!;
        button.style.transition = "opacity 2s";
        button.style.animation = "none 2s infinite";
        const style = getComputedStyle(button);
        const log = getComputedStyle(document.querySelector('[role="log"]')!);
        return [
          parseFloat(style.transitionDuration),
          parseFloat(style.animationDuration),
          style.animationIterationCount,
          log.scrollBehavior,
        ];
      });
      expect(timing).toEqual(
        reducedMotion === "reduce"
          ? [0.00001, 0.00001, "1", "auto"]
          : [2, 2, "infinite", "auto"],
      );
    },
  );
}
