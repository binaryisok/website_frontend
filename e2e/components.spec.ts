import { test, expect, type Locator, type Page } from "@playwright/test";

// Component-level visual regression on the /design gallery. Each shared
// component is captured on its own, in the dark and the light theme, with a
// few pixels of the theme background around it so focus rings and outlines
// are in the image. Interactive states (hover, keyboard focus, a checked
// option, an invalid field) get their own baselines. Unlike the full-page
// shots in e2e/gallery.spec.ts, a change to one component fails only that
// component's images. A last test fails when the gallery gains a themed
// section that no case below covers.

type Theme = "dark" | "light";
type State = "rest" | "hover" | "focus";
type Case = {
  name: string;
  section: string;
  find: (group: Locator) => Locator;
  state?: State;
};

const themes: Theme[] = ["dark", "light"];
const themeName: Record<Theme, string> = { dark: "Dark", light: "Light" };

const button = (name: string) => (group: Locator) =>
  group.getByRole("button", { name, exact: true });
const status = (text: string) => (group: Locator) =>
  group.getByRole("listitem").filter({ hasText: text });
const chip = (text: string) => (group: Locator) =>
  group.locator(".chip").filter({ hasText: text });
const field = (label: string) => (group: Locator) =>
  group.locator("label").filter({ has: group.page().getByLabel(label) });

const cases: Case[] = [
  { name: "colour-swatches", section: "Colour", find: (g) => g.locator("ul") },
  { name: "button-primary", section: "Buttons", find: button("Primary") },
  {
    name: "button-primary-hover",
    section: "Buttons",
    find: button("Primary"),
    state: "hover",
  },
  {
    name: "button-primary-focus",
    section: "Buttons",
    find: button("Primary"),
    state: "focus",
  },
  { name: "button-secondary", section: "Buttons", find: button("Secondary") },
  {
    name: "button-secondary-hover",
    section: "Buttons",
    find: button("Secondary"),
    state: "hover",
  },
  {
    name: "button-secondary-focus",
    section: "Buttons",
    find: button("Secondary"),
    state: "focus",
  },
  { name: "button-disabled", section: "Buttons", find: button("Disabled") },
  { name: "button-link", section: "Buttons", find: button("Text link") },
  {
    name: "button-link-focus",
    section: "Buttons",
    find: button("Text link"),
    state: "focus",
  },
  { name: "chip-physics", section: "Chips and status", find: chip("Physics") },
  {
    name: "chip-chemistry",
    section: "Chips and status",
    find: chip("Chemistry"),
  },
  {
    name: "chip-mathematics",
    section: "Chips and status",
    find: chip("Mathematics"),
  },
  {
    name: "status-correct",
    section: "Chips and status",
    find: status("Correct"),
  },
  {
    name: "status-partial",
    section: "Chips and status",
    find: status("Partial credit"),
  },
  { name: "status-wrong", section: "Chips and status", find: status("Wrong") },
  {
    name: "card-progress",
    section: "Cards",
    find: (g) => g.getByRole("article"),
  },
  {
    name: "card-tutor-empty",
    section: "Cards",
    find: (g) => g.locator('[data-state="empty"]'),
  },
  { name: "field", section: "Fields and options", find: field("Topic") },
  {
    name: "field-focus",
    section: "Fields and options",
    find: field("Topic"),
    state: "focus",
  },
  {
    name: "field-invalid",
    section: "Fields and options",
    find: field("Questions"),
  },
  {
    name: "options",
    section: "Fields and options",
    find: (g) => g.getByRole("group", { name: "Answer options" }),
  },
  {
    name: "option-focus",
    section: "Fields and options",
    find: (g) => g.locator("label.option").filter({ hasText: "20 m" }),
    state: "focus",
  },
];

// Room around the element for the 2 px focus ring, its offset and the
// option ring.
const pad = 8;

test.use({ viewport: { width: 1280, height: 800 } });

async function open(page: Page) {
  await page.goto("/design");
  await expect(
    page.getByRole("heading", { name: "Fields and options", level: 2 }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

// Puts the element in its state and returns the padded clip to capture.
async function prepare(page: Page, target: Locator, state: State) {
  await target.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  if (state === "hover") await target.hover();
  if (state === "focus") {
    // Keyboard focus, so :focus-visible matches as it does for Tab users.
    const control = target
      .locator("input")
      .or(target.and(page.locator("button")))
      .first();
    await control.focus();
    await page.keyboard.press("Shift");
    await expect(control).toBeFocused();
    expect(
      await control.evaluate((el) => el.matches(":focus-visible")),
    ).toBeTruthy();
  }
  const box = await target.boundingBox();
  if (!box) throw new Error("component is not rendered");
  return {
    x: Math.max(0, box.x - pad),
    y: Math.max(0, box.y - pad),
    width: box.width + 2 * pad,
    height: box.height + 2 * pad,
  };
}

for (const item of cases) {
  test("component " + item.name + " in both themes", async ({ page }) => {
    await open(page);
    const shots: Buffer[] = [];
    for (const theme of themes) {
      const group = page.getByRole("group", {
        name: item.section + ", " + themeName[theme] + " theme",
      });
      const target = item.find(group);
      await expect(target).toHaveCount(1);
      const clip = await prepare(page, target, item.state ?? "rest");
      await expect(page).toHaveScreenshot(item.name + "-" + theme + ".png", {
        clip,
        animations: "disabled",
        maxDiffPixelRatio: 0.002,
      });
      shots.push(await page.screenshot({ clip, animations: "disabled" }));
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    }
    // The light copy must repaint the component, or the light baseline only
    // repeats the dark one.
    expect(shots[0].equals(shots[1])).toBeFalsy();
  });
}

test("every themed gallery section has component screenshots", async ({
  page,
}) => {
  await open(page);
  const labels = await page
    .getByRole("group", { name: /, Dark theme$/ })
    .evaluateAll((groups) => groups.map((g) => g.getAttribute("aria-label")));
  const sections = labels.map((label) => label!.replace(/, Dark theme$/, ""));
  expect(sections.length).toBeGreaterThan(0);
  expect([...new Set(cases.map((item) => item.section))].sort()).toEqual(
    [...sections].sort(),
  );
});
