import { test, expect } from "@playwright/test";
import { MOTIONS } from "../lib/motionAudit";

// The /design/motion audit page lists every motion from lib/motionAudit.ts
// with its verdict against the reduced-motion rule. tests/motion-audit.test.ts
// keeps the inventory in step with app/globals.css.

test("motion audit lists every motion and its reduced-motion verdict", async ({
  page,
}) => {
  await page.goto("/design/motion");
  await expect(page).toHaveTitle("Motion audit · JEE Practice");
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
  await expect(
    page.getByRole("heading", { name: "Motion audit", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Reduced-motion rule", level: 2 }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(
    `All ${MOTIONS.length} motions meet the rule.`,
  );

  const table = page.getByRole("table", {
    name: "Animations and transitions against the reduced-motion rule",
  });
  const rows = table.getByRole("rowgroup").nth(1).getByRole("row");
  await expect(rows).toHaveCount(MOTIONS.length);
  for (const motion of MOTIONS) {
    const row = rows.filter({
      has: page.getByRole("rowheader", { name: motion.name }),
    });
    await expect(row).toHaveCount(1);
    await expect(row.getByRole("cell").last()).toHaveText("✓Meets");
  }

  const flip = rows.filter({ hasText: "Flashcard flip" });
  await expect(flip).toContainText("flip: opacity, transform");
  await expect(flip).toContainText(
    "Swaps flip for an opacity-only fade-in over 120 ms.",
  );
  const pulse = rows.filter({ hasText: "Loading skeleton pulse" });
  await expect(pulse).toContainText("plays once");
  await expect(pulse).toContainText("Duration 2s is not a motion token.");

  await page.getByRole("link", { name: "← Design system" }).click();
  await expect(page).toHaveURL(/\/design$/);
});

test("the audit page itself follows the rule it reports", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/design/motion");
  const link = page.getByRole("link", { name: "display settings" });
  await expect(link).toHaveCSS("transition-duration", "0.12s");
  await expect(link).toHaveCSS(
    "transition-property",
    "opacity, color, background-color, border-color",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(link).toHaveCSS(
    "transition-property",
    "color, background-color, border-color, text-decoration-color, box-shadow, opacity",
  );
});
