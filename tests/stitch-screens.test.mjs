import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SCREENS, STYLE } from "../design-system/tools/screens.mjs";

const dir = "design-system/screens";
const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));

// The first eight screens were committed before HTML output was kept.
const pngOnly = new Set([
  "01-home-today",
  "02-tutor-chat",
  "03-voice-tutor",
  "04-lesson-roadmap",
  "05-pyq-search",
  "06-assessment-question",
  "07-evaluation-review",
  "08-flashcard-review",
]);

test("generator lists the library, learn, assessment, account and flashcard review screens", () => {
  const slugs = SCREENS.map((s) => s.slug);
  assert.equal(new Set(slugs).size, slugs.length, "slugs are unique");
  for (const slug of [
    "09-library-collections",
    "10-learn-lesson-reader",
    "11-assessment-tests-hub",
    "12-account",
    "13-flashcards-review-home",
  ])
    assert.ok(slugs.includes(slug), slug + " is missing from screens.mjs");
  for (const s of SCREENS) {
    assert.equal(s.device, "MOBILE", s.slug);
    assert.ok(s.prompt.endsWith(STYLE), s.slug + " uses the shared style");
  }
});

test("manifest records every generated screen with its prompt", () => {
  assert.ok(manifest.project?.projectId, "manifest names the Stitch project");
  assert.deepEqual(
    manifest.screens.map((s) => s.slug),
    SCREENS.map((s) => s.slug),
  );
  for (const s of SCREENS) {
    const entry = manifest.screens.find((e) => e.slug === s.slug);
    assert.equal(entry.status, "ok", s.slug);
    assert.equal(entry.screen, s.screen, s.slug);
    assert.equal(entry.deviceType, s.device, s.slug);
    assert.equal(entry.prompt, s.prompt, s.slug + " prompt matches");
    assert.deepEqual(entry.files, {
      png: s.slug + ".png",
      html: s.slug + ".html",
    });
  }
});

test("committed screen outputs are PNG images and HTML documents", () => {
  for (const s of SCREENS) {
    const png = readFileSync(join(dir, s.slug + ".png"));
    assert.equal(png.subarray(0, 4).toString("hex"), "89504e47", s.slug);
    const htmlPath = join(dir, s.slug + ".html");
    if (pngOnly.has(s.slug) && !existsSync(htmlPath)) continue;
    const html = readFileSync(htmlPath, "utf8");
    assert.match(html, /<html[\s>]/i, s.slug + ".html is an HTML document");
    const entry = manifest.screens.find((e) => e.slug === s.slug);
    if (entry.bytes) {
      assert.equal(png.length, entry.bytes.png, s.slug + " png size");
      assert.equal(
        Buffer.byteLength(html),
        entry.bytes.html,
        s.slug + " html size",
      );
    }
  }
});
