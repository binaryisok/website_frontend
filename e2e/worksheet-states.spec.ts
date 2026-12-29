import { expect, test, type Page, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFParse } from "pdf-parse";
import { signup } from "./account";

// Server actions on /worksheet are same-origin POSTs; their body is the
// encoded argument list, so a PDF status poll carries "pdf" as its first value.
async function actions(page: Page) {
  const bodies: string[] = [];
  const held: Route[] = [];
  let hold: ((body: string) => boolean) | undefined;
  await page.route("**/worksheet", (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    const body = request.postData() ?? "";
    bodies.push(body);
    if (hold?.(body)) {
      hold = undefined;
      held.push(route);
      return;
    }
    return route.continue();
  });
  return {
    bodies,
    holdNext(match: (body: string) => boolean) {
      hold = match;
    },
    held: async () => {
      await expect.poll(() => held.length).toBeGreaterThan(0);
      return held.shift()!;
    },
  };
}

async function openForm(page: Page) {
  await signup(page);
  await page.goto("/worksheet");
  await expect(
    page.getByRole("button", { name: "Request worksheet" }),
  ).toBeEnabled();
}

test("invalid requests show inline errors and send nothing", async ({
  page,
}) => {
  await openForm(page);
  const calls = await actions(page);
  const topic = page.getByLabel("Topic");
  const count = page.getByLabel("Number of questions");
  await topic.fill("   ");
  await count.fill("0");
  await page.getByRole("button", { name: "Request worksheet" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Fix the marked fields to request a worksheet.",
  );
  await expect(topic).toBeFocused();
  await expect(topic).toHaveAttribute("aria-invalid", "true");
  await expect(topic).toHaveAccessibleDescription(
    "Enter a topic, for example optics.",
  );
  await expect(count).toHaveAttribute("aria-invalid", "true");
  await expect(count).toHaveAccessibleDescription(
    "Enter a whole number from 1 to 50.",
  );
  await topic.fill("Optics");
  await count.fill("51");
  await page.getByRole("button", { name: "Request worksheet" }).click();
  await expect(count).toBeFocused();
  await expect(topic).toHaveAttribute("aria-invalid", "false");
  await expect(count).toHaveAccessibleDescription(
    "Enter a whole number from 1 to 50.",
  );
  expect(calls.bodies).toHaveLength(0);
  await count.fill("2");
  await page.getByRole("button", { name: "Request worksheet" }).click();
  await expect(count).toHaveAccessibleDescription("From 1 to 50.");
  await expect(page.getByRole("listitem")).toHaveCount(2, { timeout: 30000 });
  expect(calls.bodies[0]).toContain('"Optics"');
});

test("progress shows each step and a failed PDF can be retried", async ({
  page,
}) => {
  test.setTimeout(120000);
  await openForm(page);
  const calls = await actions(page);
  await page.getByLabel("Topic").fill("Optics");
  await page.getByLabel("Number of questions").fill("2");
  calls.holdNext(() => true);
  await page.getByRole("button", { name: "Request worksheet" }).click();
  const status = page.getByRole("status");
  const bar = page.getByRole("progressbar", { name: "Worksheet progress" });
  await expect(status).toHaveText(
    "Step 1 of 2: Waiting to write your questions…",
  );
  await expect(bar).toHaveAttribute(
    "aria-valuetext",
    "Step 1 of 2: Waiting to write your questions…",
  );
  await expect(
    page.getByRole("button", { name: "Request worksheet" }),
  ).toBeDisabled();
  calls.holdNext((body) => body.startsWith('["pdf"'));
  await (await calls.held()).continue();

  const poll = await calls.held();
  await expect(status).toHaveText(/^Step 2 of 2: /);
  await expect(bar).toHaveAttribute("aria-valuetext", /^Step 2 of 2: /);
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await poll.abort();

  await expect(status).toHaveText(
    "PDF export failed. Your questions are still available below. Select Retry PDF to try again.",
  );
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(
    page.getByRole("link", { name: "Download worksheet PDF" }),
  ).toHaveCount(0);
  const retry = page.getByRole("button", { name: "Retry PDF" });
  await expect(
    page.getByRole("button", { name: "Request worksheet" }),
  ).toBeEnabled();

  await retry.click();
  const link = page.getByRole("link", { name: "Download worksheet PDF" });
  await expect(link).toBeVisible({ timeout: 90000 });
  await expect(link).toBeFocused();
  await expect(status).toHaveText("Worksheet ready.");
  await expect(retry).toHaveCount(0);
  const download = page.waitForEvent("download");
  await link.click();
  const file = await download;
  const parser = new PDFParse({ data: await readFile(await file.path()) });
  try {
    expect((await parser.getText()).text.replace(/\s+/g, " ")).toMatch(
      /Optics.*focal length 1 cm.*focal length 2 cm/,
    );
  } finally {
    await parser.destroy();
  }
});
