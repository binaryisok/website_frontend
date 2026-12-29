// Report the JavaScript a page loads before any interaction.
// Usage: node scripts/bundle.mjs [route] [base URL], against a running server.
import { gzipSync } from "node:zlib";
const route = process.argv[2] || "/tutor";
const base = process.argv[3] || "http://127.0.0.1:3100";
const html = await (await fetch(new URL(route, base))).text();
// Modern browsers skip nomodule polyfills, so they are not counted.
const sources = new Set(
  [...html.matchAll(/<script\b([^>]*)>/gi)]
    .filter(([, attributes]) => !/\bnomodule\b/i.test(attributes))
    .map(([, attributes]) => attributes.match(/\bsrc="([^"]+)"/i)?.[1])
    .filter(Boolean),
);
const kib = (bytes) => (bytes / 1024).toFixed(1) + " KiB";
let raw = 0,
  gzip = 0;
for (const src of sources) {
  const body = Buffer.from(
    await (await fetch(new URL(src, base))).arrayBuffer(),
  );
  const packed = gzipSync(body, { level: 9 }).length;
  raw += body.length;
  gzip += packed;
  console.log(src, kib(body.length), "gzip", kib(packed));
}
console.log(route, sources.size, "scripts", kib(raw), "gzip", kib(gzip));
