import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
// Step 1 of registration: the 18+ attestation and the data agreement.
export async function onboard(page: Page) {
  await page.getByLabel(/I confirm I am 18/).check();
  await page.getByLabel(/I agree that my questions/).check();
  await page.getByRole("button", { name: "Continue" }).click();
}
export async function signup(page: Page) {
  await page.goto("/auth");
  await page.getByText("Create an account").click();
  await onboard(page);
  const email = randomUUID() + "@example.org";
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill(randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(email)).toBeVisible();
  return email;
}
// Simulated microphone and playback probe for voice journeys.
export async function microphone(page: Page) {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      document.body.dataset.played = String(this.buffer?.sampleRate);
      start.apply(this, args);
    };
    // Supply real audio samples without depending on host sound hardware.
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        async getUserMedia() {
          const context = new AudioContext({ sampleRate: 16000 });
          const source = context.createOscillator();
          const sink = context.createMediaStreamDestination();
          source.connect(sink);
          source.start();
          await context.resume();
          return sink.stream;
        },
      },
    });
  });
}
