import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
export async function signup(page: Page) {
  await page.goto("/auth");
  await page.getByText("Create an account").click();
  const email = randomUUID() + "@example.org";
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill(randomUUID());
  await page.getByLabel(/I confirm I am 18/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(email)).toBeVisible();
}
