/**
 * Service worker for the app shell. The worker source is plain browser
 * JavaScript served by app/sw.js/route.ts, so every deployment (standalone
 * server, Docker image, compose stack) serves it without a public/ copy.
 *
 * Caching rules:
 * - Install precaches /offline and the /_next/static files its HTML links.
 * - Same-origin GET /_next/static/* is cache first. Those files are
 *   content-hashed and immutable, so a cached copy is never stale.
 * - Page navigations go to the network. Only when the network fails does
 *   the worker answer with the cached offline page. Page HTML is never
 *   cached, so signed-in pages never outlive the session in storage.
 * - Everything else (API calls, the tutor stream, server actions, RSC
 *   fetches, cross-origin requests) is left to the browser untouched.
 */

/** Bump when the caching rules change, so old caches are deleted. */
export const CACHE_VERSION = "v1";
export const SHELL_CACHE = `shell-${CACHE_VERSION}`;
export const STATIC_CACHE = `static-${CACHE_VERSION}`;
export const OFFLINE_PATH = "/offline";
/** Upper bound on cached static files, oldest dropped first. */
export const STATIC_LIMIT = 120;

/** The /_next/static/ paths referenced by an HTML document, deduplicated. */
export function shellAssets(html: string): string[] {
  const found = html.match(/\/_next\/static\/[^"'\s()<>\\]+/g) ?? [];
  return [...new Set(found.map((path) => path.replace(/&amp;/g, "&")))];
}

const worker = `"use strict";
const SHELL = ${JSON.stringify(SHELL_CACHE)};
const STATIC = ${JSON.stringify(STATIC_CACHE)};
const OFFLINE = ${JSON.stringify(OFFLINE_PATH)};
const LIMIT = ${STATIC_LIMIT};
const ASSETS = ${shellAssets.toString()};

async function precache() {
  const response = await fetch(OFFLINE, { cache: "no-store" });
  if (!response.ok) throw new Error("offline page returned " + response.status);
  const html = await response.clone().text();
  const cache = await caches.open(SHELL);
  await Promise.all(
    ASSETS(html).map(async (path) => {
      const asset = await fetch(path);
      if (asset.ok) await cache.put(path, asset);
    }),
  );
  await cache.put(OFFLINE, response);
}

async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMIT)).map((key) => cache.delete(key)));
}

async function fromCache(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    const cache = await caches.open(STATIC);
    await cache.put(request, copy);
    await trim(cache);
  }
  return response;
}

async function navigate(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const offline = await caches.match(OFFLINE);
    if (offline) return offline;
    throw error;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== SHELL && name !== STATIC).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(navigate(request));
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(fromCache(request));
});
`;

/** JavaScript source of the service worker served at /sw.js. */
export function workerSource() {
  return worker;
}
