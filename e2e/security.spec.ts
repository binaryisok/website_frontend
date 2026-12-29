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

test("login and rotated credentials stay outside page JavaScript", async ({
  page,
  context,
}) => {
  const visible: string[] = [];
  await page.exposeFunction("inspectResponse", (body: string) => {
    visible.push(body);
  });
  await page.addInitScript(() => {
    const original = window.fetch;
    const inspect = (
      window as typeof window & {
        inspectResponse: (text: string) => Promise<void>;
      }
    ).inspectResponse;
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (...args) {
      this.addEventListener(
        "load",
        () => {
          if (this.responseType === "" || this.responseType === "text")
            void inspect(this.responseText);
          if (this.responseType === "json")
            void inspect(JSON.stringify(this.response));
        },
        { once: true },
      );
      send.apply(this, args);
    };
    window.fetch = async (...args) => {
      const response = await original(...args);
      await inspect(
        JSON.stringify([...response.headers]) + (await response.clone().text()),
      );
      return response;
    };
  });
  const sockets: string[] = [];
  page.on("websocket", (socket) => sockets.push(socket.url()));
  page.on("console", (message) => visible.push(message.text()));
  page.on("request", (request) => {
    // Playwright's headers() omits browser-managed cookies.
    visible.push(
      request.url(),
      JSON.stringify(request.headers()),
      request.postData() ?? "",
    );
  });
  page.on("response", (response) => {
    visible.push(JSON.stringify(response.headers()));
  });
  async function snapshot() {
    const cookies = await context.cookies();
    const values = ["study-access", "study-refresh"].map((name) => {
      const cookie = cookies.find((entry) => entry.name === name);
      expect(cookie?.httpOnly).toBe(true);
      expect(cookie?.secure).toBe(true);
      expect(Boolean(cookie?.value)).toBe(true);
      return cookie!.value;
    });
    visible.push(
      JSON.stringify((await context.storageState({ indexedDB: true })).origins),
    );
    visible.push(
      await page.evaluate(async () =>
        JSON.stringify([
          document.cookie,
          localStorage,
          sessionStorage,
          document.documentElement.outerHTML,
          window.name,
          history.state,
          await window.cookieStore?.getAll(),
          performance.getEntriesByType("resource").map((entry) => entry.name),
        ]),
      ),
    );
    return values;
  }
  await signup(page);
  const original = await snapshot();
  // Force the relay to exchange the refresh cookie during a real streamed turn.
  await context.clearCookies({ name: "study-access" });
  await page.getByLabel("Your question").fill("Explain acceleration");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator('.answer[aria-busy="false"]')).toContainText(
    "Second step.",
  );
  const rotated = await snapshot();
  expect(original[1] !== rotated[1]).toBe(true);
  await page.getByText("Sign out").click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  expect(
    (await context.cookies()).some((c) =>
      ["study-access", "study-refresh"].includes(c.name),
    ),
  ).toBe(false);
  expect(
    visible.some(
      (value) =>
        value.includes("Second step.") && value.includes("client_message_id"),
    ),
  ).toBe(true);
  expect(sockets.length).toBe(0);
  // Only assert booleans so a failing check cannot print credentials in CI.
  for (const secret of [...original, ...rotated]) {
    expect(visible.some((value) => value.includes(secret))).toBe(false);
  }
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
