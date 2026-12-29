import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  OFFLINE_PATH,
  SHELL_CACHE,
  STATIC_CACHE,
  STATIC_LIMIT,
  shellAssets,
  workerSource,
} from "../lib/offline";
import { GET } from "../app/sw.js/route";
import { routes } from "../lib/metadata";

const ORIGIN = "https://study.test";

type Handler = (event: FakeEvent) => void;
type FakeEvent = {
  request?: Request;
  respondWith?: (r: Promise<Response>) => void;
  waitUntil?: (p: Promise<unknown>) => void;
};

/** In-memory CacheStorage keyed by absolute URL, in insertion order. */
function cacheStorage() {
  const stores = new Map<string, Map<string, Response>>();
  const key = (r: Request | string) =>
    new URL(typeof r === "string" ? r : r.url, ORIGIN).href;
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      put: async (r: Request | string, response: Response) => {
        store.delete(key(r));
        store.set(key(r), response);
      },
      match: async (r: Request | string) => store.get(key(r))?.clone(),
      keys: async () => [...store.keys()].map((url) => new Request(url)),
      delete: async (r: Request | string) => store.delete(key(r)),
    };
  };
  return {
    stores,
    api: {
      open,
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
      match: async (r: Request | string) => {
        for (const store of stores.values()) {
          const hit = store.get(key(r));
          if (hit) return hit.clone();
        }
      },
    },
  };
}

const offlineHtml = `<!DOCTYPE html><html><head>
<link rel="stylesheet" href="/_next/static/css/app.css" nonce="x"/>
<script src="/_next/static/chunks/main.js" async=""></script>
<link rel="preload" href="/_next/static/media/inter.woff2" as="font"/>
</head><body><h1>You are offline</h1>
<script>self.__next_f.push([1,"/_next/static/chunks/main.js"])</script>
</body></html>`;

/** Loads the served worker source with a scripted network. */
function load(network: (url: string) => Response | Promise<Response>) {
  const handlers = new Map<string, Handler>();
  const caches = cacheStorage();
  const fetched: string[] = [];
  const calls = { skipWaiting: 0, claim: 0 };
  const self = {
    location: new URL(ORIGIN + "/sw.js"),
    addEventListener: (type: string, handler: Handler) =>
      handlers.set(type, handler),
    skipWaiting: async () => void calls.skipWaiting++,
    clients: { claim: async () => void calls.claim++ },
  };
  const fetch = async (input: Request | string) => {
    const url = new URL(typeof input === "string" ? input : input.url, ORIGIN)
      .href;
    fetched.push(url);
    return network(url);
  };
  vm.runInNewContext(workerSource(), {
    self,
    caches: caches.api,
    fetch,
    URL,
    Promise,
    Error,
    Math,
    Set,
  });
  async function lifecycle(type: "install" | "activate") {
    let work: Promise<unknown> | undefined;
    handlers.get(type)!({ waitUntil: (p) => (work = p) });
    await work;
  }
  /** Dispatches a fetch event; undefined means the worker let it pass. */
  async function dispatch(request: Request) {
    let answer: Promise<Response> | undefined;
    handlers.get("fetch")!({ request, respondWith: (r) => (answer = r) });
    return answer && (await answer);
  }
  return { handlers, caches, fetched, calls, lifecycle, dispatch };
}

function navigation(path: string) {
  // Request objects cannot be built with mode "navigate", so fake the field.
  const request = new Request(ORIGIN + path);
  Object.defineProperty(request, "mode", { value: "navigate" });
  return request;
}

function online(url: string) {
  if (url === ORIGIN + OFFLINE_PATH)
    return new Response(offlineHtml, {
      headers: { "content-type": "text/html" },
    });
  if (url.includes("/_next/static/")) return new Response("asset " + url);
  return new Response("page " + url);
}

const offline = () => Promise.reject(new TypeError("Failed to fetch"));

test("shellAssets lists each linked static file once", () => {
  assert.deepEqual(shellAssets(offlineHtml), [
    "/_next/static/css/app.css",
    "/_next/static/chunks/main.js",
    "/_next/static/media/inter.woff2",
  ]);
  assert.deepEqual(
    shellAssets('<script src="/_next/static/a.js?v=1&amp;x=2">'),
    ["/_next/static/a.js?v=1&x=2"],
  );
  assert.deepEqual(shellAssets("<p>no assets</p>"), []);
});

test("the worker source parses and registers its three handlers", () => {
  new vm.Script(workerSource());
  const sw = load(online);
  assert.deepEqual([...sw.handlers.keys()].sort(), [
    "activate",
    "fetch",
    "install",
  ]);
});

test("install precaches the offline page and its static assets", async () => {
  const sw = load(online);
  await sw.lifecycle("install");
  const shell = sw.caches.stores.get(SHELL_CACHE)!;
  assert.deepEqual([...shell.keys()].sort(), [
    ORIGIN + "/_next/static/chunks/main.js",
    ORIGIN + "/_next/static/css/app.css",
    ORIGIN + "/_next/static/media/inter.woff2",
    ORIGIN + OFFLINE_PATH,
  ]);
  assert.equal(
    await shell
      .get(ORIGIN + OFFLINE_PATH)!
      .clone()
      .text(),
    offlineHtml,
  );
  assert.equal(sw.calls.skipWaiting, 1);
});

test("install fails, keeping the old worker, if the offline page errors", async () => {
  const sw = load((url) =>
    url.endsWith(OFFLINE_PATH)
      ? new Response("down", { status: 503 })
      : online(url),
  );
  await assert.rejects(sw.lifecycle("install"), /503/);
  assert.equal(sw.calls.skipWaiting, 0);
  assert.equal(sw.caches.stores.get(SHELL_CACHE), undefined);
});

test("activate deletes caches from other versions and claims clients", async () => {
  const sw = load(online);
  for (const name of ["shell-v0", "static-v0", SHELL_CACHE, STATIC_CACHE])
    await sw.caches.api.open(name);
  await sw.lifecycle("activate");
  assert.deepEqual(
    [...sw.caches.stores.keys()].sort(),
    [SHELL_CACHE, STATIC_CACHE].sort(),
  );
  assert.equal(sw.calls.claim, 1);
});

test("navigations use the network and never cache page HTML", async () => {
  const sw = load(online);
  await sw.lifecycle("install");
  const response = await sw.dispatch(navigation("/tutor"));
  assert.equal(await response!.text(), "page " + ORIGIN + "/tutor");
  for (const store of sw.caches.stores.values())
    assert.ok(!store.has(ORIGIN + "/tutor"));
});

test("a failed navigation gets the cached offline page", async () => {
  let up = true;
  const sw = load((url) => (up ? online(url) : offline()));
  await sw.lifecycle("install");
  up = false;
  const response = await sw.dispatch(navigation("/dashboard?x=1"));
  assert.equal(await response!.text(), offlineHtml);
});

test("a failed navigation with no cached offline page rejects as before", async () => {
  const sw = load(offline);
  await assert.rejects(sw.dispatch(navigation("/")), /Failed to fetch/);
});

test("server errors on navigation reach the page unchanged", async () => {
  const sw = load((url) =>
    url.endsWith(OFFLINE_PATH)
      ? online(url)
      : new Response("bad gateway", { status: 502 }),
  );
  await sw.lifecycle("install");
  const response = await sw.dispatch(navigation("/library"));
  assert.equal(response!.status, 502);
});

test("static files are cache first and stored only when successful", async () => {
  let up = true;
  const sw = load((url) =>
    !up
      ? offline()
      : url.endsWith("missing.js")
        ? new Response("nope", { status: 404 })
        : online(url),
  );
  const asset = ORIGIN + "/_next/static/chunks/page.js";
  assert.equal(
    await (await sw.dispatch(new Request(asset)))!.text(),
    "asset " + asset,
  );
  assert.ok(sw.caches.stores.get(STATIC_CACHE)!.has(asset));
  up = false;
  const before = sw.fetched.length;
  assert.equal(
    await (await sw.dispatch(new Request(asset)))!.text(),
    "asset " + asset,
  );
  assert.equal(sw.fetched.length, before, "served without the network");
  up = true;
  const missing = ORIGIN + "/_next/static/chunks/missing.js";
  assert.equal((await sw.dispatch(new Request(missing)))!.status, 404);
  assert.ok(!sw.caches.stores.get(STATIC_CACHE)!.has(missing));
});

test("the static cache keeps only the newest files", async () => {
  const sw = load(online);
  for (let i = 0; i <= STATIC_LIMIT + 4; i++)
    await sw.dispatch(new Request(`${ORIGIN}/_next/static/chunks/${i}.js`));
  const keys = [...sw.caches.stores.get(STATIC_CACHE)!.keys()];
  assert.equal(keys.length, STATIC_LIMIT);
  assert.equal(keys[0], `${ORIGIN}/_next/static/chunks/5.js`);
});

test("API, stream, server action and cross-origin requests pass through", async () => {
  const sw = load(online);
  const untouched = [
    new Request(ORIGIN + "/tutor/stream", { method: "POST", body: "{}" }),
    new Request(ORIGIN + "/tutor", {
      method: "POST",
      headers: { "next-action": "abc" },
      body: "x",
    }),
    new Request(ORIGIN + "/dashboard?_rsc=1", { headers: { rsc: "1" } }),
    new Request(ORIGIN + "/health"),
    new Request(ORIGIN + "/sw.js"),
    new Request("https://cdn.example/_next/static/chunks/a.js"),
  ];
  for (const request of untouched)
    assert.equal(await sw.dispatch(request), undefined, request.url);
  assert.deepEqual(sw.fetched, []);
});

test("/sw.js is served as uncached JavaScript", async () => {
  const response = GET();
  assert.equal(
    response.headers.get("content-type"),
    "text/javascript; charset=utf-8",
  );
  assert.equal(response.headers.get("cache-control"), "no-cache");
  assert.equal(await response.text(), workerSource());
});

test("the offline page is unindexed, static and uses design tokens only", () => {
  assert.equal(routes["/offline"].noindex, true);
  const page = readFileSync("app/offline/page.tsx", "utf8");
  assert.doesNotMatch(page, /"use client"/);
  assert.doesNotMatch(page, /#[0-9a-f]{3,8}\b|rgb\(|\[#|-\[/i);
});

test("the CSP allows same-origin workers and the layout registers one", () => {
  assert.match(readFileSync("proxy.ts", "utf8"), /"worker-src 'self'"/);
  assert.match(readFileSync("app/layout.tsx", "utf8"), /<ServiceWorker \/>/);
  const register = readFileSync("components/ServiceWorker.tsx", "utf8");
  assert.match(register, /register\("\/sw\.js", \{ scope: "\/" \}\)/);
  assert.match(register, /NODE_ENV !== "production"/);
});
