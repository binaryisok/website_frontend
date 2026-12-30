// Capture every screen into docs/screenshots/ and write its README.
// Usage: npx tsx scripts/screenshots.ts [--no-build]
// Needs Docker and Chromium, like `npm test`. Set PLATFORM_URL to capture a
// running stack instead of starting tests/backend.sh.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readme } from "../e2e/screens/readme";
import { widths } from "../e2e/screens/screens";

const out = "docs/screenshots";
// Files that do not change what the app renders.
const tooling = [
  "docs/",
  "e2e/screens/",
  "scripts/screenshots.ts",
  "playwright.screenshots.config.ts",
  "tests/screenshots.test.ts",
  "CHANGELOG.md",
];

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" }).trim();
const run = (command: string, args: string[]) =>
  execFileSync(command, args, { stdio: "inherit" });

// Not trimmed: each porcelain line starts with a two-column status.
const dirty = execFileSync(
  "git",
  ["status", "--porcelain", "--untracked-files=all"],
  {
    encoding: "utf8",
  },
)
  .split("\n")
  .filter(Boolean)
  .map((line) => line.slice(3))
  .filter((path) => !tooling.some((t) => path.startsWith(t)));
if (dirty.length) {
  console.error(
    "scripts/screenshots.ts: commit or stash these first, so the README names the code that was captured:\n  " +
      dirty.join("\n  "),
  );
  process.exit(1);
}

if (!process.argv.includes("--no-build")) run("npm", ["run", "build"]);
for (const { dir } of widths) {
  const path = join(out, dir);
  mkdirSync(path, { recursive: true });
  for (const file of readdirSync(path))
    if (file.endsWith(".png")) rmSync(join(path, file));
}
run("npx", ["playwright", "test", "-c", "playwright.screenshots.config.ts"]);
writeFileSync(
  join(out, "README.md"),
  readme({
    commit: git("rev-parse", "HEAD"),
    subject: git("log", "-1", "--format=%s"),
    date: new Date().toISOString().slice(0, 10),
  }),
);
run("npx", ["prettier", "--write", join(out, "README.md")]);
