import { screens, widths } from "./screens";

export type Capture = {
  /** Full hash of the commit whose app code was captured. */
  commit: string;
  /** Subject line of that commit. */
  subject: string;
  /** ISO date of the capture. */
  date: string;
};

/** docs/screenshots/web/README.md for one capture. */
export function readme({ commit, subject, date }: Capture) {
  const sizes = widths
    .map((w) => `${w.dir} ${w.width}×${w.height}`)
    .join(" and ");
  const rows = screens.map(
    (s) =>
      `| ${s.name} | \`${s.path}\` | ` +
      widths.map((w) => `[${w.width}](${w.dir}/${s.file}.png)`).join(" | ") +
      " |",
  );
  return [
    "# Web screenshots",
    "",
    `Taken at commit \`${commit}\` (${subject}) on ${date}.`,
    "",
    `Every page route of the production build, full page, at ${sizes} CSS pixels, in headless Chromium against the integration stack (\`tests/backend.sh\`) with its deterministic model double. The two sign-in screens are captured signed out; every other screen is captured signed in with a fresh account, so pages that read browser storage show their empty state. The viewport grows to the page height before each capture, so the fixed bottom navigation appears at the end of the page.`,
    "",
    "Recapture with `npm run screenshots` (`scripts/screenshots.ts`) on a host with Docker and Chromium. It refuses to run when the app source differs from the commit, builds, replaces these files and rewrites this README. Set `PLATFORM_URL` to capture a stack that is already running.",
    "",
    "| Screen | Address | " +
      widths
        .map((w) => `${w.dir[0].toUpperCase()}${w.dir.slice(1)}`)
        .join(" | ") +
      " |",
    "| --- | --- | " + widths.map(() => "---").join(" | ") + " |",
    ...rows,
    "",
  ].join("\n");
}
