import { test, expect } from "@playwright/test";
test.use({ viewport: { width: 390, height: 884 } });

test("learn reader shows the lesson, hint, concept check and section navigation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("jee.learn.v1.maxima-minima", "1");
      sessionStorage.setItem("seeded", "1");
    }
  });
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Learn", exact: true }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await expect(
    page.getByRole("heading", { name: "Maxima and Minima", level: 1 }),
  ).toBeVisible();
  // The saved section is restored.
  await expect(
    page.getByRole("heading", { name: "2. Second derivative test", level: 2 }),
  ).toBeVisible();
  const bar = page.getByRole("progressbar", { name: "Lesson progress" });
  await expect(bar).toHaveAttribute("aria-valuenow", "67");
  await expect(page.getByRole("region", { name: "Theorem" })).toContainText(
    "local maximum",
  );
  await expect(page.locator("main math").first()).toBeAttached();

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
    const get = (selector: string) =>
      getComputedStyle(document.querySelector(selector)!);
    const theorem = get('[aria-label="Theorem"]');
    const example = get('[aria-label="Worked example"]');
    const next = get("button.primary");
    const fill = get('[role="progressbar"] > div');
    return {
      theorem: theorem.backgroundColor === color("--color-surface-2"),
      accent: theorem.borderLeftColor === color("--color-primary"),
      card: example.backgroundColor === color("--color-surface"),
      border: example.borderTopColor === color("--color-border-strong"),
      next:
        next.backgroundColor === color("--color-primary") &&
        next.color === color("--color-on-primary"),
      progress: fill.backgroundColor === color("--color-primary"),
    };
  });
  expect(styles).toEqual({
    theorem: true,
    accent: true,
    card: true,
    border: true,
    next: true,
    progress: true,
  });

  const example = page.getByRole("region", { name: "Worked example" });
  const hint = example.getByRole("button", { name: "Show hint" });
  await expect(hint).toHaveAttribute("aria-expanded", "false");
  await hint.click();
  await expect(
    example.getByRole("button", { name: "Hide hint" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(example.getByText(/local minimum/)).toBeVisible();

  const check = page.getByRole("region", { name: "Concept check" });
  await check.getByLabel("It is definitely a local maximum").check();
  await expect(check.getByRole("status")).toContainText("Not quite");
  await check.getByLabel("The second derivative test is inconclusive").check();
  await expect(check.getByRole("status")).toContainText("Correct");

  await page.getByRole("button", { name: "Next section" }).click();
  const third = page.getByRole("heading", { level: 2 });
  await expect(third).toHaveText("3. Absolute extrema on a closed interval");
  await expect(third).toBeFocused();
  await expect(bar).toHaveAttribute("aria-valuenow", "100");
  await expect(page.getByRole("button", { name: "Next section" })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(third).toHaveText("3. Absolute extrema on a closed interval");

  await page.getByRole("button", { name: "Previous" }).click();
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(
    "1. First derivative test",
  );
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Ask tutor" })).toHaveAttribute(
    "href",
    "/tutor",
  );
});

test("learn reader works when storage is denied", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("denied");
      },
    }),
  );
  await page.goto("/learn");
  await expect(
    page.getByRole("alert").filter({ hasText: "Browser storage unavailable" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(
    "1. First derivative test",
  );
  await page.getByRole("button", { name: "Next section" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(
    "2. Second derivative test",
  );
});
