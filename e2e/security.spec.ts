import { test, expect } from "@playwright/test";
import { signup } from "./account";
test("responses isolate scripts and deny embedding", async ({
  page,
  request,
}) => {
  const response = await page.goto("/");
  const headers = response!.headers();
  expect(headers).toMatchObject({
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "strict-transport-security": "max-age=31536000",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=(), geolocation=(), microphone=(self)",
  });
  const policy = headers["content-security-policy"];
  expect(policy).toMatch(/script-src 'nonce-[^']+' 'strict-dynamic';/);
  expect(policy).toContain("frame-ancestors 'none'");
  expect(
    (await request.get("/")).headers()["content-security-policy"],
  ).not.toEqual(policy);
  expect(
    await page.evaluate(() => {
      const s = document.createElement("button");
      s.setAttribute("onclick", "document.body.id='executed'");
      s.click();
      return document.body.id;
    }),
  ).toBe("");
});
test("forwarded HTTP cannot downgrade cookies and model markup stays inert", async ({
  page,
}) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-proto": "http" });
  await signup(page);
  const cookies = (await page.context().cookies()).filter((c) =>
    c.name.startsWith("study-"),
  );
  expect(cookies).toHaveLength(2);
  for (const cookie of cookies)
    expect(cookie).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    });
  await page.getByLabel("Your question").fill("markup test");
  await page.getByRole("button", { name: "Send" }).click();
  const log = page.getByRole("log");
  await expect(log).toContainText("<img src=x");
  await expect(log.locator("math msup")).toHaveCount(1);
  await expect(log.locator("img, a, script, [onerror]")).toHaveCount(0);
});
