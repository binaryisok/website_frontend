import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  SITE_NAME,
  fullTitle,
  practiceMetadata,
  rootMetadata,
  routeMetadata,
  routes,
  siteUrl,
  type RoutePath,
} from "../lib/metadata";
import { sets } from "../lib/questions";

function pages(dir = "app", base = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory())
      return pages(join(dir, entry.name), `${base}/${entry.name}`);
    return entry.name === "page.tsx" ? [base || "/"] : [];
  });
}

function withSite<T>(value: string | undefined, run: () => T): T {
  const saved = process.env.STUDY_SITE_URL;
  if (value === undefined) delete process.env.STUDY_SITE_URL;
  else process.env.STUDY_SITE_URL = value;
  try {
    return run();
  } finally {
    if (saved === undefined) delete process.env.STUDY_SITE_URL;
    else process.env.STUDY_SITE_URL = saved;
  }
}

const statics = Object.keys(routes) as RoutePath[];

test("every page route has metadata wired from its page or layout", () => {
  const found = pages();
  const dynamic = found.filter((p) => p.includes("["));
  assert.deepEqual(dynamic, ["/practice/[subject]"]);
  assert.deepEqual(
    found.filter((p) => !p.includes("[")).sort(),
    [...statics].sort(),
  );
  for (const path of statics) {
    const dir = path === "/" ? "app" : `app${path}`;
    const source = ["page.tsx", "layout.tsx"]
      .map((file) => join(dir, file))
      .filter(existsSync)
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
    assert.ok(
      source.includes(`export const metadata = routeMetadata("${path}");`),
      `${path} exports routeMetadata`,
    );
  }
  const practice = readFileSync("app/practice/[subject]/page.tsx", "utf8");
  assert.match(practice, /generateMetadata[\s\S]*practiceMetadata\(/);
  assert.match(readFileSync("app/layout.tsx", "utf8"), /rootMetadata\(\)/);
});

test("client pages get metadata from a pass-through server layout", () => {
  for (const path of statics) {
    const dir = path === "/" ? "app" : `app${path}`;
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    if (!page.startsWith('"use client"')) continue;
    const layout = join(dir, "layout.tsx");
    assert.ok(existsSync(layout), `${layout} exists`);
    assert.doesNotMatch(readFileSync(layout, "utf8"), /"use client"/);
  }
});

test("titles keep the existing tab format and are unique", () => {
  assert.equal(fullTitle(), SITE_NAME);
  assert.deepEqual(routeMetadata("/settings").title, {
    absolute: "Account · JEE Practice",
  });
  assert.deepEqual(routeMetadata("/learn").title, {
    absolute: "Maxima and Minima · JEE Practice",
  });
  assert.deepEqual(routeMetadata("/").title, { absolute: "JEE Practice" });
  const titles = statics.map((p) => JSON.stringify(routeMetadata(p).title));
  assert.equal(new Set(titles).size, titles.length);
});

test("Open Graph and Twitter tags mirror the title and description", () => {
  withSite(undefined, () => {
    for (const path of statics) {
      const meta = routeMetadata(path);
      const title = (meta.title as { absolute: string }).absolute;
      const description = meta.description!;
      assert.ok(
        description.length >= 50 && description.length <= 160,
        `${path} description is ${description.length} characters`,
      );
      assert.deepEqual(
        meta.openGraph,
        {
          type: "website",
          siteName: SITE_NAME,
          locale: "en_IN",
          title,
          description,
        },
        path,
      );
      assert.deepEqual(meta.twitter, { card: "summary", title, description });
    }
  });
});

test("signed-in, review session, share, offline, design gallery and motion audit routes are excluded from search indexing", () => {
  const hidden = statics.filter((p) => routeMetadata(p).robots);
  assert.deepEqual(hidden.sort(), [
    "/design",
    "/design/motion",
    "/evaluate",
    "/offline",
    "/review/session",
    "/settings",
    "/settings/display",
    "/share",
    "/tutor",
    "/worksheet",
  ]);
  assert.deepEqual(routeMetadata("/tutor").robots, {
    index: false,
    follow: false,
  });
});

test("canonical and og:url appear only with a valid STUDY_SITE_URL", () => {
  withSite(undefined, () => {
    assert.equal(routeMetadata("/library").alternates, undefined);
    assert.equal(rootMetadata().metadataBase, undefined);
  });
  withSite("https://jee.example.org/ignored/path", () => {
    const meta = routeMetadata("/library");
    assert.deepEqual(meta.alternates, { canonical: "/library" });
    assert.equal(
      (meta.openGraph as { url?: string }).url,
      "/library",
      "og:url is resolved against metadataBase",
    );
    const root = rootMetadata();
    assert.equal(String(root.metadataBase), "https://jee.example.org/");
    assert.equal(root.alternates, undefined, "404 pages get no canonical");
    assert.equal((root.openGraph as { url?: string }).url, undefined);
  });
});

test("siteUrl accepts only plain http and https origins", () => {
  assert.equal(
    String(siteUrl("http://127.0.0.1:3100")),
    "http://127.0.0.1:3100/",
  );
  for (const bad of [
    "",
    "not a url",
    "javascript:alert(1)",
    "ftp://jee.example.org",
    "https://user:pass@jee.example.org",
    "https://jee.example.org/?q=1",
  ])
    assert.equal(siteUrl(bad), undefined, bad);
});

test("practice pages describe their subject and topic", () => {
  withSite("https://jee.example.org", () => {
    for (const [id, set] of Object.entries(sets)) {
      const meta = practiceMetadata(id);
      const title = `${set.name} practice · JEE Practice`;
      assert.deepEqual(meta.title, { absolute: title });
      assert.match(meta.description!, new RegExp(set.topic, "i"));
      assert.equal((meta.openGraph as { title: string }).title, title);
      assert.deepEqual(meta.alternates, { canonical: `/practice/${id}` });
    }
  });
  assert.deepEqual(practiceMetadata("history"), {
    title: { absolute: SITE_NAME },
  });
  assert.deepEqual(practiceMetadata("__proto__"), {
    title: { absolute: SITE_NAME },
  });
});
