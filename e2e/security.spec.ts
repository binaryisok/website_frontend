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

test("neither session credential crosses into browser JavaScript", async ({
  page,
}) => {
  const bodies: Promise<string>[] = [];
  const frames: string[] = [];
  page.on("websocket", (socket) =>
    socket.on("framesent", ({ payload }) => frames.push(payload.toString())),
  );
  page.on("response", (response) => {
    if (
      response.ok() &&
      ["document", "fetch", "xhr"].includes(response.request().resourceType())
    )
      bodies.push(response.text().catch(() => ""));
  });
  await signup(page);
  await page.getByLabel("Your question").fill("Explain acceleration");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("log")).toContainText("Second step.");
  const visible = await page.evaluate(() =>
    JSON.stringify([
      document.cookie,
      localStorage,
      sessionStorage,
      document.documentElement.innerHTML,
    ]),
  );
  const values = [visible, ...frames, ...(await Promise.all(bodies))];
  const credentials = (await page.context().cookies()).filter((c) =>
    ["study-access", "study-refresh"].includes(c.name),
  );
  expect(credentials.length).toBe(2);
  for (const credential of credentials) {
    expect(credential.httpOnly).toBe(true);
    expect(values.some((value) => value.includes(credential.value))).toBe(
      false,
    );
  }
  expect(frames.length).toBe(0);
});

test("the relay rejects cross-site requests and browser-supplied auth frames", async ({
  page,
}) => {
  await signup(page);
  const statuses = await page.evaluate(async () => {
    const conversation = { id: crypto.randomUUID(), cursor: 0 };
    const request = (turn: object) =>
      fetch("/tutor/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turn, conversation }),
      }).then((r) => r.status);
    return Promise.all([
      request({
        type: "auth",
        conversation_id: conversation.id,
        access_token: crypto.randomUUID(),
      }),
      request({
        type: "text",
        text: "Why?",
        client_message_id: crypto.randomUUID(),
      }),
    ]);
  });
  expect(statuses).toEqual([400, 401]);
  expect(
    (
      await page.request.post("/tutor/stream", {
        headers: { "sec-fetch-site": "cross-site" },
        data: {},
      })
    ).status(),
  ).toBe(403);
});
