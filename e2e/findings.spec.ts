import { test, expect, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { microphone, onboard, signup } from "./account";

// Computed colours of `button` and of the primary tokens, read in the page.
function colours(button: Locator) {
  return button.evaluate((node) => {
    const probe = document.createElement("span");
    probe.style.background = "var(--color-primary)";
    probe.style.color = "var(--color-on-primary)";
    document.body.append(probe);
    const token = getComputedStyle(probe);
    const style = getComputedStyle(node);
    const result = {
      background: style.backgroundColor,
      color: style.color,
      primary: token.backgroundColor,
      onPrimary: token.color,
    };
    probe.remove();
    return result;
  });
}

async function keepsPrimaryOnHover(button: Locator) {
  await expect(button).toBeEnabled();
  await button.hover();
  const hovered = await colours(button);
  expect(hovered.background).toBe(hovered.primary);
  expect(hovered.color).toBe(hovered.onPrimary);
  expect(hovered.background).not.toBe(hovered.color);
}

async function ask(page: Page, question: string) {
  await page.getByLabel("Your question").fill(question);
  await page.getByRole("button", { name: "Send" }).click();
}

// F1: a hovered primary button keeps the primary background and its label.
test("F1: hovered primary buttons keep a readable label", async ({ page }) => {
  await page.goto("/auth");
  await keepsPrimaryOnHover(page.getByRole("button", { name: "Sign in" }));
  await page.getByText("Create an account").click();
  await keepsPrimaryOnHover(page.getByRole("button", { name: "Continue" }));
  await onboard(page);
  await keepsPrimaryOnHover(
    page.getByRole("button", { name: "Create account" }),
  );
  await signup(page);
  await page.getByLabel("Your question").fill("Explain acceleration");
  await keepsPrimaryOnHover(page.getByRole("button", { name: "Send" }));
  // Secondary buttons still change surface on hover.
  const dictate = page.getByRole("button", { name: "Dictate" });
  const before = (await colours(dictate)).background;
  await dictate.hover();
  // Read the colour once the hover transition has finished.
  await dictate.evaluate((node) =>
    Promise.all(node.getAnimations().map((a) => a.finished)),
  );
  expect((await colours(dictate)).background).not.toBe(before);
});

// F3: a failed voice turn reads as failed, not as stopped by the user.
test("F3: a failed voice turn shows its error and Not finished", async ({
  page,
}) => {
  await microphone(page);
  await signup(page);
  await page.route("**/tutor/stream", (route) =>
    route.fulfill({
      body:
        JSON.stringify({
          type: "failed",
          event_id: 1,
          client_message_id: route.request().postDataJSON().turn
            .client_message_id,
        }) + "\n",
    }),
  );
  await page.getByText("Record voice", { exact: true }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.waitForTimeout(1100);
  await page.getByRole("button", { name: "Send recording" }).click();
  const answer = page.locator(".answer");
  await expect(answer).toHaveAttribute("data-state", "error");
  await expect(answer).toContainText("Not finished");
  await expect(answer).toContainText("The voice reply did not arrive.");
  await expect(answer).not.toContainText("Stopped");
  await expect(page.getByText("Retry upload")).toBeVisible();
});

// F4: the tutor offers the worksheet, PYQ and evaluation pages after a
// failed turn as well as before the first question.
test("F4: follow-up links stay available after a failed turn", async ({
  page,
}) => {
  await signup(page);
  const links = ["PYQ practice", "Create worksheet", "Evaluate worksheet"];
  for (const name of links)
    await expect(page.getByRole("link", { name })).toBeVisible();
  // The tutor accepts the question and then fails it. A question it never
  // accepts is rolled back instead and leaves no failed turn.
  await page.route("**/tutor/stream", (route) =>
    route.fulfill({
      body:
        JSON.stringify({
          type: "failed",
          event_id: 1,
          client_message_id: route.request().postDataJSON().turn
            .client_message_id,
        }) + "\n",
    }),
  );
  await ask(page, "Explain acceleration");
  await expect(page.locator(".answer")).toHaveAttribute("data-state", "error");
  for (const name of links)
    await expect(page.getByRole("link", { name })).toBeVisible();
  await page.getByRole("link", { name: "Create worksheet" }).click();
  await expect(page).toHaveURL(/\/worksheet$/);
  await expect(page.getByLabel("Topic")).toBeVisible();
});

// Resolves a colour token to its computed rgb() value in the page.
function token(page: Page, name: string) {
  return page.evaluate((name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(--color-${name})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);
}

async function failVoiceTurn(page: Page) {
  await microphone(page);
  await signup(page);
  await page.route("**/tutor/stream", (route) =>
    route.fulfill({
      body:
        JSON.stringify({
          type: "failed",
          event_id: 1,
          client_message_id: route.request().postDataJSON().turn
            .client_message_id,
        }) + "\n",
    }),
  );
  await page.getByText("Record voice", { exact: true }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.waitForTimeout(1100);
  await page.getByRole("button", { name: "Send recording" }).click();
  await expect(page.locator(".answer")).toHaveAttribute("data-state", "error");
}

// F5: leaving the tutor for the worksheet and coming back keeps the
// conversation; a reload or signing out starts a new one.
test("F5: the conversation survives a visit to the worksheet page", async ({
  page,
}) => {
  const email = randomUUID() + "@example.org";
  const password = randomUUID();
  await page.goto("/auth?mode=register");
  await onboard(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText(/Reloading or signing out starts/)).toBeVisible();
  const conversations: string[] = [];
  await page.route("**/tutor/stream", (route) => {
    conversations.push(route.request().postDataJSON().conversation.id);
    return route.continue();
  });
  await ask(page, "Explain acceleration");
  const log = page.getByRole("log");
  await expect(log.locator(".answer")).toHaveText("First step. Second step.");
  await page.getByRole("link", { name: "Create worksheet" }).click();
  await expect(page.getByLabel("Topic")).toBeVisible();
  await page.getByRole("link", { name: "Back to tutor" }).click();
  await expect(log).toContainText("Explain acceleration");
  await expect(log.locator(".answer")).toHaveText("First step. Second step.");
  await expect(page.getByText("No questions yet.")).toHaveCount(0);
  // The next question continues the same backend conversation.
  await ask(page, "And velocity?");
  await expect(log.locator("article")).toHaveCount(2);
  await expect(log.locator(".answer").last()).toHaveText(
    "First step. Second step.",
  );
  expect(conversations).toHaveLength(2);
  expect(conversations[1]).toBe(conversations[0]);
  await page.reload();
  await expect(page.getByText("No questions yet.")).toBeVisible();
  await ask(page, "Explain acceleration");
  await expect(log.locator(".answer")).toHaveText("First step. Second step.");
  // Signing out forgets it, even when the same account signs in again.
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText("No questions yet.")).toBeVisible();
  await expect(log).toBeEmpty();
});

// F6: an unchecked age box gets an inline message, not the native bubble.
// The first-run step checks the age box, then the data agreement.
test("F6: the age confirmation is validated inline", async ({ page }) => {
  await page.goto("/auth");
  await page.getByText("Create an account").click();
  const adult = page.getByLabel(/I confirm I am 18/);
  const consent = page.getByLabel(/I agree that my questions/);
  // Nothing for Chromium to report with its own validation bubble.
  expect(await adult.evaluate((box: HTMLInputElement) => box.required)).toBe(
    false,
  );
  const next = page.getByRole("button", { name: "Continue" });
  await next.click();
  await expect(adult).toBeFocused();
  await expect(adult).toHaveAttribute("aria-invalid", "true");
  await expect(adult).toHaveAccessibleDescription(
    "Confirm you are 18 or older to register.",
  );
  await expect(consent).toHaveAccessibleDescription(
    "Confirm you agree to how your data is stored to register.",
  );
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByLabel("Email")).toHaveCount(0);
  await adult.check();
  await expect(page.getByText("Confirm you are 18 or older")).toHaveCount(0);
  await expect(adult).toHaveAttribute("aria-invalid", "false");
  await next.click();
  await expect(consent).toBeFocused();
  await expect(page.getByLabel("Email")).toHaveCount(0);
  await consent.check();
  await expect(consent).toHaveAttribute("aria-invalid", "false");
  await next.click();
  await expect(
    page.getByRole("heading", { name: "Step 2 of 2: Email and password" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email")).toBeFocused();
  // Back keeps both boxes checked.
  await page.getByRole("button", { name: "Back to age and data" }).click();
  await expect(adult).toBeFocused();
  await expect(adult).toBeChecked();
  await expect(consent).toBeChecked();
  await next.click();
  const email = randomUUID() + "@example.org";
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill(randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(email)).toBeVisible();
});

// F7: the recording bar is drawn with tokens.
test("F7: the recording progress bar uses tokens", async ({ page }) => {
  await microphone(page);
  await signup(page);
  await page.getByText("Record voice", { exact: true }).click();
  const bar = page.getByRole("progressbar", { name: "Recording time" });
  await expect(bar).toHaveAttribute("aria-valuemax", "60");
  await expect(page.locator("progress")).toHaveCount(0);
  const style = await bar.evaluate((node) => ({
    track: getComputedStyle(node).backgroundColor,
    fill: getComputedStyle(node.firstElementChild!).backgroundColor,
  }));
  expect(style.track).toBe(await token(page, "surface-3"));
  expect(style.fill).toBe(await token(page, "warning"));
  await page.getByRole("button", { name: "Discard recording" }).click();
});

// F8: the worksheet page uses the auth field styling, the study navigation
// and a full-width download.
test("F8: the worksheet page matches the auth and tutor styling", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto("/auth");
  const field = (node: Element) => {
    const s = getComputedStyle(node);
    return [s.borderTopLeftRadius, s.borderTopWidth, s.borderTopColor];
  };
  const auth = await page.getByLabel("Email").evaluate(field);
  await signup(page);
  await page.getByRole("link", { name: "Create worksheet" }).click();
  for (const label of ["Topic", "Number of questions"])
    expect(await page.getByLabel(label).evaluate(field)).toEqual(auth);
  expect(auth[1]).not.toBe("0px");
  const back = page.getByRole("link", { name: "Back to tutor" });
  expect(
    await back.evaluate((node) => getComputedStyle(node).textDecorationLine),
  ).toBe("underline");
  await expect(page.getByRole("navigation", { name: "Study" })).toBeVisible();
  await page.getByLabel("Topic").fill("Optics");
  await page.getByLabel("Number of questions").fill("2");
  await page.getByRole("button", { name: "Request worksheet" }).click();
  const link = page.getByRole("link", { name: "Download worksheet PDF" });
  await expect(link).toBeVisible({ timeout: 90000 });
  const form = page.getByRole("button", { name: "Request worksheet" });
  const [linkBox, formBox] = await Promise.all([
    link.boundingBox(),
    form.locator("xpath=ancestor::form").boundingBox(),
  ]);
  expect(linkBox!.width).toBeCloseTo(formBox!.width, 0);
  expect(linkBox!.height).toBeGreaterThanOrEqual(44);
  const colours = await link.evaluate((node) => ({
    background: getComputedStyle(node).backgroundColor,
    color: getComputedStyle(node).color,
  }));
  expect(colours).toEqual({
    background: await token(page, "primary"),
    color: await token(page, "on-primary"),
  });
});

// F9: the Read aloud box is centred on its label and the tutor controls.
test("F9: the Read aloud checkbox lines up with the controls", async ({
  page,
}) => {
  await signup(page);
  const box = await page
    .getByRole("checkbox", { name: "Read aloud" })
    .boundingBox();
  const label = await page
    .locator("label", { hasText: "Read aloud" })
    .evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node.lastChild!);
      const text = range.getBoundingClientRect();
      return text.top + text.height / 2;
    });
  const dictate = await page
    .getByRole("button", { name: "Dictate" })
    .boundingBox();
  const middle = box!.y + box!.height / 2;
  expect(Math.abs(middle - label)).toBeLessThanOrEqual(1.5);
  expect(Math.abs(middle - (dictate!.y + dictate!.height / 2))).toBeLessThan(2);
});

// F10: pages load with an icon and no failed requests or console errors.
test("F10: pages load without console errors or 404s", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`);
  });
  for (const path of ["/", "/auth", "/review"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(problems).toEqual([]);
  const href = await page.locator('link[rel="icon"]').getAttribute("href");
  const icon = await page.request.get(href!);
  expect(icon.status()).toBe(200);
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");
});

// F17: a browser asking for /favicon.ico, as Chromium does after the
// server action redirect from /worksheet to /auth, gets the app icon.
test("F17: /favicon.ico serves the app icon", async ({ page }) => {
  const favicon = await page.request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  expect(favicon.headers()["content-type"]).toContain("image/svg+xml");
  await page.goto("/");
  const href = await page.locator('link[rel="icon"]').getAttribute("href");
  const icon = await page.request.get(href!);
  expect(await favicon.text()).toBe(await icon.text());
});

// F11: the dot before the account is neutral, not a warning.
test("F11: the account dot is neutral", async ({ page }) => {
  await signup(page);
  const dot = page
    .getByRole("link", { name: "Account settings" })
    .locator("[data-account-dot]");
  const colour = await dot.evaluate((node) => getComputedStyle(node).color);
  expect(colour).toBe(await token(page, "text-3"));
  expect(colour).not.toBe(await token(page, "warning"));
});

// F12: the landing page links to sign-in and registration.
test("F12: the landing page links to sign in and create account", async ({
  page,
}) => {
  await page.goto("/");
  const account = page.getByRole("navigation", { name: "Account" });
  await account.getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto("/");
  await account.getByRole("link", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create account" }),
  ).toBeVisible();
  await expect(page.getByLabel(/I confirm I am 18/)).toBeVisible();
});

// F13 and F14: the recovery buttons are spaced like the controls, and the
// failed answer leads with its status and shows the error once.
test("F13, F14: a failed voice turn is laid out cleanly", async ({ page }) => {
  await failVoiceTurn(page);
  const gap = async (left: string, right: string) => {
    const [a, b] = await Promise.all([
      page.getByRole("button", { name: left, exact: true }).boundingBox(),
      page.getByRole("button", { name: right, exact: true }).boundingBox(),
    ]);
    return b!.x - (a!.x + a!.width);
  };
  const controls = await gap("Dictate", "Record voice");
  expect(controls).toBeGreaterThan(0);
  expect(await gap("Retry upload", "Discard recording")).toBeCloseTo(
    controls,
    0,
  );
  const answer = page.locator(".answer");
  expect((await answer.innerText()).trimStart()).toMatch(/^Not finished/);
  const message = "The voice reply did not arrive.";
  await expect(page.getByRole("status")).toContainText(message);
  const shown = await page.evaluate((message) => {
    return [...document.querySelectorAll("p, span")].filter((node) => {
      const box = node.getBoundingClientRect();
      return (
        node.textContent?.startsWith(message) && box.width > 1 && box.height > 1
      );
    }).length;
  }, message);
  expect(shown).toBe(1);
});

// F15: the Create an account toggle reads as a text link, like Study desk.
test("F15: the account toggle on /auth reads as a text link", async ({
  page,
}) => {
  await page.goto("/auth");
  const look = (node: Element) => {
    const s = getComputedStyle(node);
    return {
      background: s.backgroundColor,
      color: s.color,
      line: s.textDecorationLine,
      border: s.borderTopWidth,
      fontSize: s.fontSize,
    };
  };
  const desk = await page
    .getByRole("link", { name: "← Study desk" })
    .evaluate(look);
  for (const name of ["Create an account", "Use existing account"]) {
    const toggle = page.getByRole("button", { name });
    for (const hovered of [false, true]) {
      if (hovered) await toggle.hover();
      expect(await toggle.evaluate(look)).toEqual({
        ...desk,
        background: "rgba(0, 0, 0, 0)",
        border: "0px",
      });
    }
    expect(desk.color).toBe(await token(page, "primary"));
    const box = await toggle.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(24);
    expect(box!.height).toBeLessThan(44);
    await toggle.click();
  }
});

// F16: a failed voice turn restored after another page drops the upload
// advice, because the recording is not kept and Retry upload is gone.
test("F16: a restored failed voice turn offers only working actions", async ({
  page,
}) => {
  await failVoiceTurn(page);
  const answer = page.locator(".answer");
  await expect(answer).toContainText("Retry the upload");
  await expect(page.getByText("Retry upload")).toBeVisible();
  await page.getByRole("link", { name: "Create worksheet" }).click();
  await expect(page.getByLabel("Topic")).toBeVisible();
  await page.getByRole("link", { name: "Back to tutor" }).click();
  await expect(answer).toHaveAttribute("data-state", "error");
  await expect(answer).toContainText(
    "The voice reply did not arrive. Record again or type your question.",
  );
  await expect(answer).not.toContainText("Retry the upload");
  await expect(page.getByText("Retry upload")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Record voice", exact: true }),
  ).toBeVisible();
});
