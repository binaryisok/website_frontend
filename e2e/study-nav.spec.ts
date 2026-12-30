import { test, expect, type Page } from "@playwright/test";

// The study bar is fixed to the bottom of the viewport. On a 390 px phone it
// must stay pinned while the page scrolls, and the page must end above it,
// so that once a student scrolls to the end nothing is left behind the bar.
test.use({ viewport: { width: 390, height: 844 } });

// Every screen with the bar that opens without an account. The review home
// and Today are seeded with missed questions so their lists are long.
const routes = ["/", "/dashboard", "/review", "/library", "/assessment"];

const seed = (page: Page) =>
  page.addInitScript(() => {
    localStorage.setItem("jee.practice.v1.physics", "[1,0]");
    localStorage.setItem("jee.practice.v1.chemistry", "[1,0]");
    localStorage.setItem("jee.practice.v1.mathematics", "[1,0]");
  });

type Layout = {
  position: string;
  navTop: number;
  navBottom: number;
  viewport: number;
  scrolled: number;
  overlaps: string[];
};

// Measures the bar and every visible piece of content outside it. Content
// counts when it has a box of its own: text, a control, an image or a
// bordered panel. Visually hidden text (sr-only) is 1 px and is skipped.
const measure = (page: Page) =>
  page.evaluate((): Layout => {
    const nav = document.querySelector('nav[aria-label="Study"]')!;
    const bar = nav.getBoundingClientRect();
    const overlaps: string[] = [];
    for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
      if (nav.contains(el) || el.closest("dialog, script, style, template"))
        continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const box = el.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue;
      const ownText = [...el.childNodes].some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim(),
      );
      const bordered = parseFloat(style.borderBottomWidth) > 0;
      const control = el.matches("a, button, input, select, textarea, svg");
      if (!ownText && !bordered && !control) continue;
      // Half a pixel absorbs subpixel rounding at the shared edge.
      if (box.bottom > bar.top + 0.5 && box.top < bar.bottom)
        overlaps.push(
          `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 40)}" ${Math.round(box.top)}–${Math.round(box.bottom)}`,
        );
    }
    return {
      position: getComputedStyle(nav).position,
      navTop: bar.top,
      navBottom: bar.bottom,
      viewport: window.innerHeight,
      scrolled: window.scrollY,
      overlaps,
    };
  });

const toEnd = (page: Page) =>
  page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );

for (const route of routes) {
  test(`the study bar on ${route} is fixed at 390 px and covers no content`, async ({
    page,
  }) => {
    await seed(page);
    await page.goto(route);
    const nav = page.getByRole("navigation", { name: "Study" });
    await expect(nav).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const top = await measure(page);
    expect(top.position).toBe("fixed");
    expect(top.navBottom).toBeCloseTo(top.viewport, 0);

    await toEnd(page);
    const end = await measure(page);
    // Still pinned to the viewport after scrolling, not left in the flow.
    expect(end.position).toBe("fixed");
    expect(end.navBottom).toBeCloseTo(end.viewport, 0);
    expect(end.navTop).toBeCloseTo(top.navTop, 0);
    expect(end.overlaps).toEqual([]);
  });
}

test("the study bar and the page end clear the bottom safe area", async ({
  page,
  context,
}) => {
  // A phone with a home indicator reports a 34 px bottom safe area.
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { bottom: 34 },
  });
  await seed(page);
  for (const route of ["/", "/review"]) {
    await page.goto(route);
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
      "content",
      /viewport-fit=cover/,
    );
    const nav = page.getByRole("navigation", { name: "Study" });
    await expect(nav).toHaveCSS("padding-bottom", "34px");
    // The tabs sit above the safe area, inside the bar.
    const tabs = await nav
      .getByRole("link")
      .evaluateAll((links) =>
        links.map((l) => l.getBoundingClientRect().bottom),
      );
    for (const bottom of tabs) expect(bottom).toBeLessThanOrEqual(844 - 34);
    await toEnd(page);
    expect((await measure(page)).overlaps).toEqual([]);
  }
});
