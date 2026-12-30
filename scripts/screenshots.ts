// Capture every screen into docs/screenshots/web/ and write its README.
// Usage: npm run screenshots [-- --no-build]
// Needs Docker and Chromium, like `npm test`. Set PLATFORM_URL to capture a
// running stack instead of starting tests/backend.sh.
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { join } from "node:path";
import { readme } from "../e2e/screens/readme";
import { out, widths } from "../e2e/screens/screens";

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
// True when package.json differs from HEAD in the screenshots script alone.
function onlyScreenshotScript() {
  const strip = (text: string) => {
    const json = JSON.parse(text);
    delete json.scripts?.screenshots;
    return json;
  };
  return isDeepStrictEqual(
    strip(git("show", "HEAD:package.json")),
    strip(readFileSync("package.json", "utf8")),
  );
}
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
  .filter((path) => !tooling.some((t) => path.startsWith(t)))
  .filter((path) => path !== "package.json" || !onlyScreenshotScript());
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
