import { microphone, signup } from "./account";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("signup, stream, interrupt, sign out and return", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const email = randomUUID() + "@example.org",
    password = randomUUID();
  await page.goto("/tutor");
  await page.getByText("Create an account").click();
  async function credentials() {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel(/Password/).fill(password);
  }
  await credentials();
  await page.getByLabel(/I confirm I am 18/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole("button", { name: /ball is thrown/ }).click();
  await expect(page.getByRole("log")).toContainText("At the top");
  await expect(page.locator(".answer")).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("log")).toContainText("Answer: 20 m.");
  await expect(page.getByRole("log").locator("math")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByLabel("Your question").fill("explain momentum");
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByText("Stop answer").click();
  await expect(page.getByRole("log")).toContainText("Stopped");
  await page.getByText("Sign out").click();
  await credentials();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByRole("log")).toBeEmpty();
});

test("dictation can be reviewed and streamed AI speech can be stopped", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", {
      value: class {
        onresult?: (event: unknown) => void;
        onend?: () => void;
        start() {
          this.onresult?.({ results: [[{ transcript: "Explain gravity" }]] });
          this.onend?.();
        }
        abort() {}
      },
    });
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        pause: () => {
          document.body.dataset.paused = "yes";
        },
        resume: () => {
          delete document.body.dataset.paused;
        },
        speak: (utterance: SpeechSynthesisUtterance) => {
          if (!document.body.dataset.attempt) {
            document.body.dataset.attempt = "1";
            utterance.dispatchEvent(new Event("error"));
            return;
          }
          document.body.dataset.spoken = utterance.text;
        },
        cancel: () => {
          delete document.body.dataset.spoken;
        },
      },
    });
  });
  await page.goto("/auth");
  await page.getByText("Create an account").click();
  await page.getByLabel("Email").fill(randomUUID() + "@example.org");
  await page.getByLabel(/Password/).fill(randomUUID());
  await page.getByLabel(/I confirm I am 18/).check();
  await page.getByRole("button", { name: "Create account" }).click();

  await page.getByLabel("Read aloud").check();
  await page.getByText("Dictate", { exact: true }).click();
  await expect(page.getByLabel("Your question")).toHaveValue("Explain gravity");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Could not read the reply aloud",
  );
  await page.getByRole("button", { name: "Retry read aloud" }).click();
  await expect(page.getByRole("status")).not.toContainText(
    "Could not read the reply aloud",
  );
  await page.getByText("Pause audio").click();
  await expect(page.locator("body")).toHaveAttribute("data-paused", "yes");
  await page.getByText("Resume audio").click();
  await expect(page.locator("body")).not.toHaveAttribute("data-paused", "yes");
  await expect(page.locator("body")).toHaveAttribute(
    "data-spoken",
    "First step. Second step.",
  );
  await page.getByText("Stop audio").click();
  await expect(page.getByRole("log")).toContainText("Second step.");
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken", /.+/);
});

test("send microphone PCM and receive transcript and reply", async ({
  page,
}) => {
  await microphone(page);
  await signup(page);
  async function sendVoice() {
    await page.getByText("Record voice", { exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Send recording" }),
    ).toBeVisible();
    await page.waitForTimeout(1100);
    await page.getByRole("button", { name: "Send recording" }).click();
  }
  await sendVoice();
  await expect(page.getByRole("log")).toContainText("Voice received");
  await expect(page.getByRole("log")).toContainText("Voice answer");
  await expect(page.locator("body")).toHaveAttribute("data-played", "24000");
  await page.evaluate(() => {
    AudioBufferSourceNode.prototype.start = () => {
      throw new Error("Playback unavailable");
    };
  });
  await sendVoice();
  await expect(page.getByRole("status")).toContainText(
    "Could not play tutor audio",
  );
  await expect(page.locator(".answer")).toHaveText([
    "Voice answer",
    "Voice answer",
  ]);
});

for (const [error, message] of [
  ["NotAllowedError", "Microphone permission denied"],
  ["NotFoundError", "No microphone found"],
]) {
  test(
    "microphone " + error + " explains the fix and recovers",
    async ({ page }) => {
      await microphone(page);
      // Fails until the test grants access, like a browser permission prompt.
      await page.addInitScript((name) => {
        const devices = navigator.mediaDevices;
        const allow = devices.getUserMedia.bind(devices);
        devices.getUserMedia = async (constraints) => {
          if (document.body.dataset.allowed !== "yes")
            throw new DOMException("Denied", name);
          return allow(constraints);
        };
      }, error);
      await signup(page);
      const record = page.getByText("Record voice", { exact: true });
      await record.click();
      await expect(page.getByRole("status")).toContainText(message);
      await expect(page.getByRole("status")).toContainText(
        "Record voice again",
      );
      await expect(record).toBeEnabled();
      await expect(record).toBeFocused();
      await page.getByLabel("Your question").fill("Explain acceleration");
      await page.getByRole("button", { name: "Send" }).click();
      await expect(page.getByRole("log")).toContainText("Second step.");
      await page.evaluate(() => (document.body.dataset.allowed = "yes"));
      await record.click();
      await expect(page.getByRole("status")).toContainText("Recording started");
      await page.waitForTimeout(1100);
      await page.getByRole("button", { name: "Send recording" }).click();
      await expect(page.getByRole("log")).toContainText("Voice answer");
    },
  );
}

test("missing reply audio without browser speech keeps the text and no dead retry", async ({
  page,
}) => {
  await microphone(page);
  await page.addInitScript(() =>
    Object.defineProperty(window, "speechSynthesis", { value: undefined }),
  );
  await signup(page);
  await page.route("**/tutor/stream", async (route) => {
    const turn = route.request().postDataJSON().turn;
    const events = [
      { type: "transcript", data: "Voice received" },
      { type: "delta", data: "Text only answer" },
      { type: "done" },
    ];
    await route.fulfill({
      body: events
        .map(
          (event, i) =>
            JSON.stringify({
              ...event,
              event_id: i + 1,
              client_message_id: turn.client_message_id,
            }) + "\n",
        )
        .join(""),
    });
  });
  await page.getByText("Record voice", { exact: true }).click();
  await page.waitForTimeout(1100);
  await page.getByRole("button", { name: "Send recording" }).click();
  await expect(page.getByRole("log")).toContainText("Text only answer");
  await expect(page.getByRole("status")).toContainText(
    "The reply text is shown above",
  );
  await expect(
    page.getByRole("button", { name: "Retry read aloud" }),
  ).toHaveCount(0);
  await expect(page.getByText("Retry upload")).toHaveCount(0);
  await page.getByLabel("Read aloud").click();
  await expect(page.getByLabel("Read aloud")).not.toBeChecked();
  await expect(page.getByRole("status")).toContainText(
    "Read aloud is not available in this browser",
  );
});

test("resume a truncated stream from the last displayed event", async ({
  page,
}) => {
  await signup(page);
  const cursors: number[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/tutor/stream"))
      cursors.push(request.postDataJSON().conversation.cursor);
  });
  await page.evaluate(() => {
    const original = window.fetch;
    let interrupted = false;
    window.fetch = async (...args) => {
      const response = await original(...args);
      if (interrupted || !response.url.endsWith("/tutor/stream"))
        return response;
      interrupted = true;
      const lines = (await response.text()).trim().split("\n");
      const first = lines.findIndex(
        (line) => JSON.parse(line).type === "delta",
      );
      return new Response(lines.slice(0, first + 1).join("\n") + "\n");
    };
  });
  await page.getByLabel("Your question").fill("Why?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator('.answer[aria-busy="false"]')).toHaveText(
    "First step. Second step.",
  );
  expect(cursors).toEqual([0, 1]);
});

test("recording stops at 60 seconds and waits for consent", async ({
  page,
}) => {
  await microphone(page);
  await page.clock.install();
  await signup(page);
  await page.getByText("Record voice", { exact: true }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuemax",
    "60",
  );
  await page.clock.fastForward(59000);
  await expect(page.getByRole("timer")).toContainText("59 / 60");
  await page.clock.fastForward(1000);
  await expect(page.getByRole("status")).toContainText("stopped at 60 seconds");
  await expect(page.getByRole("log")).toBeEmpty();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByText("Record voice", { exact: true })).toBeEnabled();
});

for (const [result, message] of [
  ["rejected", "upload rejected"],
  ["empty", "No speech detected"],
  ["failed", "The voice reply did not arrive"],
]) {
  test("voice recovery: " + result, async ({ page }) => {
    await microphone(page);
    await signup(page);
    let release!: () => void;
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    const uploads: string[] = [];
    await page.route("**/tutor/stream", async (route) => {
      const turn = route.request().postDataJSON().turn;
      expect(turn.audio.length).toBeGreaterThan(0);
      uploads.push(turn.audio);
      await wait;
      if (uploads.length > 1) {
        // The first reply was simulated, so the gateway has never seen that
        // conversation. The page keeps it after an empty transcript.
        const body = route.request().postDataJSON();
        if (result === "empty")
          body.conversation = { id: randomUUID(), cursor: 0 };
        return route.continue({ postData: JSON.stringify(body) });
      }
      if (result === "rejected") return route.fulfill({ status: 413 });
      const events =
        result === "empty"
          ? [{ type: "transcript", data: " " }, { type: "done" }]
          : [{ type: "failed" }];
      await route.fulfill({
        body: events
          .map(
            (event, i) =>
              JSON.stringify({
                ...event,
                event_id: i + 1,
                client_message_id: turn.client_message_id,
              }) + "\n",
          )
          .join(""),
      });
    });
    await page.getByText("Record voice", { exact: true }).click();
    await expect(page.getByRole("progressbar")).toBeVisible();
    await page.waitForTimeout(1100);
    await page.getByRole("button", { name: "Send recording" }).click();
    try {
      await expect(page.getByRole("status")).toContainText(
        "Uploading recording",
      );
    } finally {
      release();
    }
    await expect(page.getByRole("status")).toContainText(message);
    if (result === "empty") {
      const answer = page.locator(".answer").last();
      await expect(page.locator(".question").last()).toHaveText(
        "No speech detected",
      );
      await expect(answer).toHaveAttribute("data-state", "error");
      await expect(answer).toContainText("Not finished");
      await expect(answer).toContainText("Record again closer");
      await expect(page.getByText("Retry upload")).toHaveCount(0);
      // Follow-up links stay available after a failed turn (audit F4).
      await expect(page.getByText("Create worksheet")).toBeVisible();
      const record = page.getByText("Record voice", { exact: true });
      await expect(record).toBeFocused();
      await record.click();
      await page.waitForTimeout(1100);
      await page.getByRole("button", { name: "Send recording" }).click();
      await expect(page.getByRole("log")).toContainText("Voice answer");
      expect(uploads.length).toBe(2);
    } else {
      await expect(page.locator(".answer").last()).toHaveAttribute(
        "data-state",
        "error",
      );
      await expect(page.getByRole("status")).toContainText("Retry the upload");
      await expect(page.getByText("Discard recording")).toBeVisible();
      await page.getByText("Retry upload").click();
      await expect(page.getByRole("log")).toContainText("Voice answer");
      expect(uploads.length === 2 && uploads[0] === uploads[1]).toBe(true);
    }
    await expect(page.getByText("Record voice", { exact: true })).toBeEnabled();
  });
}

for (const status of [401, 410]) {
  test(
    "lost session " +
      status +
      " preserves the draft and retries in a fresh conversation",
    async ({ page }) => {
      await signup(page);
      const conversations: string[] = [];
      await page.route("**/tutor/stream", (route) => {
        conversations.push(route.request().postDataJSON().conversation.id);
        return conversations.length === 1
          ? route.fulfill({ status })
          : route.continue();
      });
      const question = page.getByLabel("Your question");
      await question.fill("Why does gravity accelerate objects?");
      await page.getByRole("button", { name: "Send" }).click();
      await expect(page.getByRole("status")).toContainText(
        status === 401 ? "Session expired" : "session is gone",
      );
      if (status === 401)
        await expect(
          page.getByRole("link", { name: "Sign in again" }),
        ).toHaveAttribute("href", "/auth");
      await expect(question).toHaveValue(
        "Why does gravity accelerate objects?",
      );
      await question.fill("Next question");
      await page.getByRole("button", { name: "Retry question" }).click();
      const answer = page.locator(".answer").last();
      await expect(answer).toHaveText("First step.");
      await expect(answer).toHaveAttribute("aria-busy", "true");
      await expect(answer).toHaveText("First step. Second step.");
      await expect(question).toHaveValue("Next question");
      expect(new Set(conversations).size).toBe(2);
    },
  );
}
