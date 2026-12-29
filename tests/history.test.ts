import test from "node:test";
import assert from "node:assert/strict";
import { loadResults, saveResult, misses } from "../lib/history";
test("invalid or obsolete results are ignored", () => {
  for (const raw of ["null", "broken", "[1]", "[0,4]", "{}", '["1",2]'])
    assert.deepEqual(loadResults({ getItem: () => raw }), {});
});
test("storage failure is distinguishable from no attempts", () => {
  assert.throws(() =>
    loadResults({
      getItem() {
        throw Error();
      },
    }),
  );
  assert.deepEqual(loadResults({ getItem: () => null }), {});
});
test("retry only changes misses and rejects stale attempts", () => {
  const records = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => records.get(k) ?? null,
      setItem: (k: string, v: string) => records.set(k, v),
    },
  });
  try {
    assert.equal(saveResult("physics", [0, 2]), true);
    saveResult("chemistry", [0, 0]);
    assert.deepEqual(misses("physics", [0, 2]), [0]);
    assert.equal(saveResult("physics", [1], [0, 2]), true);
    assert.equal(saveResult("physics", [3], [0, 2]), false);
    assert.deepEqual(loadResults(localStorage), {
      physics: [1, 2],
      chemistry: [0, 0],
    });
  } finally {
    Reflect.deleteProperty(globalThis, "localStorage");
  }
});
