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
  await expect(example.getByText("JEE Main", { exact: true })).toBeVisible();
  // The contents sidebar only shows on wide screens.
  await expect(
    page.getByRole("navigation", { name: "Lesson contents" }),
  ).toBeHidden();
  const hint = example.getByRole("button", { name: "Show hint" });
  await expect(hint).toHaveAttribute("aria-expanded", "false");
  await hint.click();
  await expect(
    example.getByRole("button", { name: "Hide hint" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(example.getByText(/local minimum/)).toBeVisible();
  // The hint row and its steps sit in bordered boxes, as in the design.
  const hintStyles = await example.evaluate((node) => {
    const root = getComputedStyle(document.documentElement);
    const color = (name: string) => {
      const probe = document.createElement("i");
      probe.style.color = root.getPropertyValue(name);
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const toggle = getComputedStyle(node.querySelector("[aria-controls]")!);
    const steps = getComputedStyle(node.querySelector("ul")!);
    return {
      toggle: toggle.borderTopColor === color("--color-border-strong"),
      label: toggle.color === color("--color-primary"),
      steps:
        steps.borderTopColor === color("--color-border-strong") &&
        steps.backgroundColor === color("--color-bg"),
    };
  });
  expect(hintStyles).toEqual({ toggle: true, label: true, steps: true });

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

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });
  test("learn reader shows a contents sidebar beside the reader", async ({
    page,
  }) => {
    await page.goto("/learn");
    const contents = page.getByRole("navigation", { name: "Lesson contents" });
    await expect(contents).toBeVisible();
    const entries = contents.getByRole("button");
    await expect(entries).toHaveText([
      "1. First derivative test",
      "2. Second derivative test",
      "3. Absolute extrema on a closed interval",
    ]);
    await expect(entries.nth(0)).toHaveAttribute("aria-current", "step");

    // The reader keeps layout.reading-max-width beside layout.sidebar-width.
    const sidebar = (await contents.boundingBox())!;
    const reader = (await page.locator("main").boundingBox())!;
    expect(sidebar.width).toBe(280);
    expect(reader.width).toBe(720);
    expect(reader.x).toBeGreaterThanOrEqual(sidebar.x + sidebar.width);

    await entries.nth(2).click();
    const heading = page.getByRole("heading", { level: 2 });
    await expect(heading).toHaveText(
      "3. Absolute extrema on a closed interval",
    );
    await expect(heading).toBeFocused();
    await expect(
      page.getByRole("progressbar", { name: "Lesson progress" }),
    ).toHaveAttribute("aria-valuenow", "100");
    await expect(entries.nth(2)).toHaveAttribute("aria-current", "step");
    await expect(entries.nth(0)).not.toHaveAttribute("aria-current");
    // Leave the entry so the hover surface does not apply.
    await page.mouse.move(0, 0);

    const styles = await contents.evaluate(async (node) => {
      // Read the colours once the state transitions have finished.
      await Promise.all(
        node.getAnimations({ subtree: true }).map((a) => a.finished),
      );
      const root = getComputedStyle(document.documentElement);
      const color = (name: string) => {
        const probe = document.createElement("i");
        probe.style.color = root.getPropertyValue(name);
        document.body.append(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return value;
      };
      const current = getComputedStyle(
        node.querySelector('[aria-current="step"]')!,
      );
      return {
        accent: current.borderLeftColor === color("--color-primary"),
        text: current.color === color("--color-primary"),
        surface: current.backgroundColor === color("--color-surface-2"),
      };
    });
    expect(styles).toEqual({ accent: true, text: true, surface: true });
    await page.reload();
    await expect(heading).toHaveText(
      "3. Absolute extrema on a closed interval",
    );
  });
});
