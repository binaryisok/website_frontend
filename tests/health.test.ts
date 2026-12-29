import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../app/health/route";
test("health response", async () => {
  const r = GET();
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { status: "ok" });
});
