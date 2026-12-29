import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { format } from "prettier";

test("committed client declarations match regeneration from the pinned contracts", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "study-client-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const dir of ["contracts", "design-system"])
    symlinkSync(resolve(dir), join(cwd, dir), "dir");
  for (const dir of ["lib/api", "styles"])
    mkdirSync(join(cwd, dir), { recursive: true });
  execFileSync(process.execPath, [resolve("scripts/generate.mjs")], { cwd });
  for (const stem of [
    "auth",
    "socket-v2",
    "accounts",
    "study",
    "tutor",
    "voice",
    "frames",
  ]) {
    const file = "lib/api/" + stem + ".d.ts";
    const expected = await format(readFileSync(join(cwd, file), "utf8"), {
      filepath: file,
    });
    assert.equal(
      readFileSync(file, "utf8"),
      expected,
      file + " differs from contract. Run npm run generate.",
    );
  }
});
