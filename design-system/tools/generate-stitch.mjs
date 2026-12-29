// Generates the priority screens listed in screens.mjs with Google Stitch.
// Usage: STITCH_API_KEY=... node design-system/tools/generate-stitch.mjs [--only=slug,slug]
// Resumable: screens that already have both PNG and HTML on disk are skipped.
// The API key is read from the environment by the SDK and never written to disk.
import { stitch } from "@google/stitch-sdk";
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SCREENS } from "./screens.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "screens");
const manifestPath = path.join(outDir, "manifest.json");

if (!process.env.STITCH_API_KEY) {
  console.error("STITCH_API_KEY is not set");
  process.exit(1);
}

const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);

async function exists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function loadJson(p, fallback) {
  try { return JSON.parse(await readFile(p, "utf8")); } catch { return fallback; }
}

// Asset download URLs need credentials and return a JSON wrapper, so assets are
// fetched through the Stitch `download_file` tool using the file resource name.
async function fileNames(screen) {
  let html = screen.data?.htmlCode?.name;
  let image = screen.data?.screenshot?.name;
  if (!html || !image) {
    const raw = await screen.client.callTool("get_screen", {
      projectId: screen.projectId, screenId: screen.screenId,
      name: `projects/${screen.projectId}/screens/${screen.screenId}`,
    });
    html ||= raw?.htmlCode?.name;
    image ||= raw?.screenshot?.name;
  }
  return { html, image };
}

async function downloadFile(client, name, dest, kind) {
  const raw = await client.callTool("download_file", { name });
  let buf;
  if (kind === "html") {
    const html = raw?.html ?? raw?.content ?? raw?.text;
    if (typeof html !== "string" || !html.length) throw new Error(`download_file returned no html (keys: ${Object.keys(raw || {}).join(",")})`);
    buf = Buffer.from(html, "utf8");
  } else {
    const img = raw?.image ?? raw?.data ?? raw?.bytes;
    if (typeof img === "string") buf = Buffer.from(img, "base64");
    else if (img instanceof Uint8Array) buf = Buffer.from(img);
    else if (typeof img?.data === "string") buf = Buffer.from(img.data, "base64");
    if (!buf?.length) throw new Error(`download_file returned no image (keys: ${Object.keys(raw || {}).join(",")})`);
    if (buf.subarray(0, 4).toString("hex") !== "89504e47") throw new Error(`image is not PNG (magic ${buf.subarray(0, 4).toString("hex")})`);
  }
  await writeFile(dest, buf);
  return buf.length;
}

async function withRetry(fn, label, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try { return await fn(); } catch (e) {
      lastErr = e;
      console.error(`[${label}] attempt ${i} failed: ${e?.message || e}`);
      if (i < attempts) await new Promise((r) => setTimeout(r, 5000 * i));
    }
  }
  throw lastErr;
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const manifest = await loadJson(manifestPath, { project: null, generatedWith: "@google/stitch-sdk", screens: [] });

  // Reuse the Stitch project recorded in the manifest so new screens share its design context.
  let projectInfo = manifest.project;
  let project;
  if (projectInfo?.projectId) {
    project = stitch.project(projectInfo.projectId);
  } else {
    project = await withRetry(() => stitch.createProject("JEE Study Platform – Design Lane"), "createProject");
    projectInfo = { projectId: project.projectId, title: "JEE Study Platform – Design Lane" };
  }
  manifest.project = projectInfo;
  console.log(`project ${projectInfo.projectId}`);

  for (const s of SCREENS) {
    if (only.length && !only.includes(s.slug)) continue;
    const png = `${s.slug}.png`;
    const html = `${s.slug}.html`;
    const entry = { screen: s.screen, slug: s.slug, deviceType: s.device, prompt: s.prompt, files: { png, html }, status: "pending" };
    if ((await exists(path.join(outDir, png))) && (await exists(path.join(outDir, html)))) {
      console.log(`[${s.slug}] already on disk, skipping`);
      const prev = manifest.screens.find((x) => x.slug === s.slug);
      if (prev && prev.status === "ok") continue;
      entry.status = "ok";
    } else {
      const t0 = Date.now();
      try {
        const screen = await withRetry(() => project.generate(s.prompt, s.device), s.slug, 2);
        entry.screenId = screen.screenId;
        const names = await withRetry(() => fileNames(screen), `${s.slug}:names`);
        if (!names.html || !names.image) throw new Error(`missing file names (html=${!!names.html}, image=${!!names.image})`);
        const htmlBytes = await withRetry(() => downloadFile(screen.client, names.html, path.join(outDir, html), "html"), `${s.slug}:html`);
        const pngBytes = await withRetry(() => downloadFile(screen.client, names.image, path.join(outDir, png), "png"), `${s.slug}:png`);
        entry.bytes = { png: pngBytes, html: htmlBytes };
        entry.seconds = Math.round((Date.now() - t0) / 1000);
        entry.status = "ok";
        console.log(`[${s.slug}] ok in ${entry.seconds}s (png ${pngBytes}B, html ${htmlBytes}B)`);
      } catch (e) {
        entry.status = "failed";
        entry.error = String(e?.message || e).slice(0, 500);
        console.error(`[${s.slug}] FAILED: ${entry.error}`);
      }
    }
    manifest.screens = manifest.screens.filter((x) => x.slug !== s.slug).concat(entry).sort((a, b) => a.slug.localeCompare(b.slug));
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  }

  const ok = manifest.screens.filter((x) => x.status === "ok").length;
  console.log(`done: ${ok}/${SCREENS.length} ok`);
  process.exit(ok === SCREENS.length ? 0 : 2);
}

main().catch((e) => { console.error(e); process.exit(1); });
