import { test, expect, type Page } from "@playwright/test";
import { signup } from "./account";

// Replace the tutor stream with one the test feeds frame by frame.
async function heldStream(page: Page) {
  await page.addInitScript(() => {
    const original = window.fetch;
    const encoder = new TextEncoder();
    window.fetch = async (input, init) => {
      if (String(input) !== "/tutor/stream") return original(input, init);
      const id = JSON.parse(String(init!.body)).turn.client_message_id;
      let eventId = 0;
      let controller!: ReadableStreamDefaultController<Uint8Array>;
      const body = new ReadableStream<Uint8Array>({
        start: (c) => void (controller = c),
      });
      Object.assign(window, {
        __frame: (frame: object) =>
          controller.enqueue(
            encoder.encode(
              JSON.stringify({
                ...frame,
                event_id: ++eventId,
                client_message_id: id,
              }) + "\n",
            ),
          ),
      });
      return new Response(body);
    };
  });
  return (frame: object) =>
    page.evaluate(
      (frame) =>
        (window as unknown as { __frame(f: object): void }).__frame(frame),
      frame,
    );
}

function motion(page: Page, selector: string) {
  return page
    .locator(selector)
    .first()
    .evaluate((node) => {
      const style = getComputedStyle(node);
      return {
        name: style.animationName,
        duration: style.animationDuration,
        easing: style.animationTimingFunction,
      };
    });
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe("prefers-reduced-motion: " + reducedMotion, () => {
    const reduce = reducedMotion === "reduce";
    test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion }));

    test("tutor turns enter and streaming follows the motion rule", async ({
      page,
    }) => {
      const frame = await heldStream(page);
      await signup(page);
      await page.getByLabel("Your question").fill("Explain acceleration");
      await page.getByRole("button", { name: "Send" }).click();
      const answer = page.locator(".answer");
      await expect(answer).toHaveAttribute("aria-busy", "true");
      expect(await motion(page, ".tutor article")).toEqual(
        reduce
          ? { name: "fade-in", duration: "0.12s", easing: expect.any(String) }
          : {
              name: "enter",
              duration: "0.2s",
              easing: "cubic-bezier(0.05, 0.7, 0.1, 1)",
            },
      );
      await frame({ type: "delta", data: "Acceleration is the rate" });
      await frame({ type: "delta", data: " of change of velocity. It is" });
      if (reduce) {
        // One finished sentence at a time, never part of one.
        await expect(answer).toHaveText(
          "Acceleration is the rate of change of velocity.",
        );
      } else {
        await expect(answer).toHaveText(
          "Acceleration is the rate of change of velocity. It is",
        );
      }
      await frame({ type: "delta", data: " a vector" });
      await frame({ type: "done" });
      await expect(answer).toHaveAttribute("aria-busy", "false");
      await expect(answer).toHaveText(
        "Acceleration is the rate of change of velocity. It is a vector",
      );
    });

    test("controls fade state changes and the sheet slides only with full motion", async ({
      page,
    }) => {
      await signup(page);
      await page.goto("/settings");
      const button = page.getByRole("button", { name: "Delete account" });
      const transition = await button.evaluate((node) => {
        const style = getComputedStyle(node);
        return [style.transitionProperty, style.transitionDuration];
      });
      expect(transition).toEqual(
        reduce
          ? ["opacity, color, background-color, border-color", "0.12s"]
          : [
              "color, background-color, border-color, text-decoration-color, box-shadow, opacity",
              "0.12s",
            ],
      );
      await button.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect(await motion(page, "dialog[open]")).toEqual(
        reduce
          ? { name: "fade-in", duration: "0.12s", easing: expect.any(String) }
          : {
              name: "sheet-in",
              duration: "0.32s",
              easing: "cubic-bezier(0.05, 0.7, 0.1, 1)",
            },
      );
      const loops = await page.evaluate(() => {
        const bar = document.createElement("div");
        bar.className = "skeleton";
        document.body.append(bar);
        const style = getComputedStyle(bar);
        return [style.animationName, style.animationIterationCount];
      });
      expect(loops).toEqual(["pulse", reduce ? "1" : "infinite"]);
    });
  });
}
