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
    const button = style('section[aria-labelledby="delete-title"] > button');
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

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/auth$/);
});
