import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { signup } from "./account";
import { initials } from "../lib/account";
test.use({ viewport: { width: 390, height: 884 } });

test("account screen shows the profile, sign-in, data, session and danger zone", async ({
  page,
}) => {
  const email = await signup(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Account settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(
    page.getByRole("heading", { name: "Account", level: 1 }),
  ).toBeVisible();
  await expect(page).toHaveTitle("Account · JEE Practice");

  const profile = page.getByRole("region", { name: email });
  await expect(profile).toContainText(initials(email));
  await expect(profile.getByText("Free plan")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Sign-in" }).getByText(email),
  ).toBeVisible();
  const exportButton = page.getByRole("button", {
    name: "Export my data",
    exact: true,
  });
  await expect(exportButton).toHaveAccessibleDescription(
    "Account and study data as a JSON file",
  );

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
    const style = (selector: string) =>
      getComputedStyle(document.querySelector(selector)!);
    const profile = style('section[aria-labelledby="profile-email"]');
    const avatar = style('section[aria-labelledby="profile-email"] > span');
    const row = style("button.row");
    const danger = style('section[aria-labelledby="delete-title"]');
    const button = style('section[aria-labelledby="delete-title"] button');
    return {
      card: profile.backgroundColor === color("--color-surface"),
      border: profile.borderTopColor === color("--color-border"),
      radius:
        profile.borderTopLeftRadius ===
        root.getPropertyValue("--radius-md").trim(),
      avatar: avatar.color === color("--color-primary"),
      row: row.backgroundColor === color("--color-surface"),
      text: row.color === color("--color-text"),
      danger: danger.borderTopColor === color("--color-error"),
      button: button.color === color("--color-error"),
      outline: button.borderTopColor === color("--color-error"),
    };
  });
  expect(styles).toEqual({
    card: true,
    border: true,
    radius: true,
    avatar: true,
    row: true,
    text: true,
    danger: true,
    button: true,
    outline: true,
  });

  // Layout details from the reference: a sticky app bar, a truncated
  // profile line with the full address in its title, and the Sign-in row
  // still showing the whole address.
  const layout = await page.evaluate(() => {
    const header = getComputedStyle(document.querySelector("main > header")!);
    const name = document.querySelector<HTMLElement>("#profile-email")!;
    return {
      sticky: header.position === "sticky" && header.top === "0px",
      bar:
        header.backgroundColor ===
        getComputedStyle(document.body).backgroundColor,
      ellipsis: getComputedStyle(name).textOverflow === "ellipsis",
      title: name.title,
    };
  });
  expect(layout).toEqual({
    sticky: true,
    bar: true,
    ellipsis: true,
    title: email,
  });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(
    page.getByRole("link", { name: "Back to study desk" }),
  ).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));

  const file = page.waitForEvent("download");
  await exportButton.click();
  const download = await file;
  expect(download.suggestedFilename()).toBe("account.json");
  expect(
    JSON.parse(await readFile(await download.path(), "utf8")).account.email,
  ).toBe(email);

  // Delete opens a modal confirmation; Cancel and Escape keep the account.
  const open = page.getByRole("button", { name: "Delete account" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Confirm account deletion" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription(/30 days to restore/);
  await expect(dialog.getByLabel("Confirm password")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();

  // On a phone the dialog is a bottom sheet with a close button.
  await open.click();
  const sheet = await dialog.evaluate(async (element) => {
    // Measure where the sheet settles, after its entrance animation.
    await Promise.all(element.getAnimations().map((a) => a.finished));
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      bottom: Math.round(window.innerHeight - box.bottom),
      width: Math.round(box.width) === document.documentElement.clientWidth,
      corners: style.borderBottomLeftRadius,
    };
  });
  expect(sheet).toEqual({ bottom: 0, width: true, corners: "0px" });
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();

  // From 640px it is a centred dialog with rounded corners.
  await page.setViewportSize({ width: 1024, height: 884 });
  await open.click();
  const centred = await dialog.evaluate(async (element) => {
    // Measure where the sheet settles, after its entrance animation.
    await Promise.all(element.getAnimations().map((a) => a.finished));
    const box = element.getBoundingClientRect();
    return {
      gap: Math.abs(box.top - (window.innerHeight - box.bottom)) <= 1,
      width: Math.round(box.width) <= 448,
      corners: getComputedStyle(element).borderBottomLeftRadius,
    };
  });
  const tokens = JSON.parse(
    await readFile("design-system/tokens.json", "utf8"),
  );
  expect(centred).toEqual({
    gap: true,
    width: true,
    corners: tokens.radius.lg.$value + "px",
  });
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/auth$/);
});

// The deletion password is checked inline against the login password schema,
// so nothing the backend would refuse with BAD_REQUEST is sent.
test("delete dialog checks the password inline and sends nothing while invalid", async ({
  page,
}) => {
  await signup(page);
  await page.goto("/settings");
  // The profile loads through a server action POST, so listen after it shows.
  const open = page.getByRole("button", { name: "Delete account" });
  await expect(open).toBeVisible();
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Confirm account deletion" });
  const password = dialog.getByLabel("Confirm password");
  const confirm = dialog.getByRole("button", { name: "Confirm delete" });
  await confirm.click();
  await expect(password).toBeFocused();
  await expect(password).toHaveAttribute("aria-invalid", "true");
  await expect(password).toHaveAccessibleDescription("Enter your password.");
  await password.fill("short");
  await confirm.click();
  await expect(password).toHaveAccessibleDescription(
    "Enter a password of 12 to 128 characters.",
  );
  // Fixing the field clears its message without another submit.
  await password.fill("x".repeat(12));
  await expect(password).toHaveAttribute("aria-invalid", "false");
  await expect(dialog.getByText("Enter a password of")).toHaveCount(0);
  expect(posts).toEqual([]);
  await expect(dialog).toBeVisible();
});
