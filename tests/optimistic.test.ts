import test from "node:test";
import assert from "node:assert/strict";
import { createStore, optimistically } from "../lib/optimistic";
import {
  NO_SHEET,
  exportFailed as sheetExportFailed,
  exported,
  exporting as sheetExporting,
  pdfJobFor,
  received,
  requested,
  type SheetState,
} from "../lib/worksheet";
import {
  exportFailed,
  exporting,
  failed,
  patchResult,
  queued,
  startResults,
  type GradingState,
} from "../lib/evaluation";

type Counter = { count: number; label: string };
const add =
  (n: number) =>
  (state: Counter): Counter => ({ ...state, count: state.count + n });

test("an optimistic update shows at once and leaves the confirmed state alone", () => {
  const seen: number[] = [];
  const store = createStore<Counter>({ count: 0, label: "a" }, (view) =>
    seen.push(view.count),
  );
  store.apply(add(1));
  assert.equal(store.view().count, 1);
  assert.equal(store.confirmed().count, 0);
  assert.deepEqual(seen, [1]);
});

test("rollback restores the confirmed state and keeps later pending updates", () => {
  const store = createStore<Counter>({ count: 0, label: "a" });
  const first = store.apply(add(1));
  store.apply(add(10));
  assert.equal(store.view().count, 11);
  store.rollback(first);
  assert.equal(store.view().count, 10);
  assert.equal(store.confirmed().count, 0);
});

test("commit folds the optimistic patch, or the server's patch, into the confirmed state", () => {
  const store = createStore<Counter>({ count: 0, label: "a" });
  const own = store.apply(add(1));
  store.commit(own);
  assert.deepEqual(store.confirmed(), { count: 1, label: "a" });
  const server = store.apply(add(1));
  store.commit(server, add(5));
  assert.equal(store.confirmed().count, 6);
  assert.equal(store.view().count, 6);
});

test("settling an update twice or with an unknown ID changes nothing", () => {
  const seen: number[] = [];
  const store = createStore<Counter>({ count: 0, label: "a" }, (view) =>
    seen.push(view.count),
  );
  const id = store.apply(add(1));
  store.commit(id);
  store.rollback(id);
  store.commit(id, add(100));
  store.rollback(999);
  assert.equal(store.view().count, 1);
  assert.deepEqual(seen, [1, 1]);
});

test("facts set while an update is pending survive its rollback", () => {
  const store = createStore<Counter>({ count: 0, label: "a" });
  const id = store.apply(add(1));
  store.set((state) => ({ ...state, label: "job-1" }));
  assert.deepEqual(store.view(), { count: 1, label: "job-1" });
  store.rollback(id);
  assert.deepEqual(store.view(), { count: 0, label: "job-1" });
});

test("onChange receives the previous confirmed state", () => {
  const changes: [number, number, number][] = [];
  const store = createStore<Counter>(
    { count: 0, label: "a" },
    (view, confirmed, previous) =>
      changes.push([view.count, confirmed.count, previous.count]),
  );
  const id = store.apply(add(2));
  store.commit(id);
  store.set(add(1));
  assert.deepEqual(changes, [
    [2, 0, 0],
    [2, 2, 0],
    [3, 3, 2],
  ]);
});

test("optimistically commits on success and rolls back and rethrows on failure", async () => {
  const store = createStore<Counter>({ count: 0, label: "a" });
  let during = -1;
  const result = await optimistically(
    store,
    add(1),
    async () => {
      during = store.view().count;
      return 7;
    },
    (value) => add(value),
  );
  assert.equal(result, 7);
  assert.equal(during, 1);
  assert.equal(store.confirmed().count, 7);
  await assert.rejects(
    optimistically(store, add(1), async () => {
      during = store.view().count;
      throw Error("refused");
    }),
    /refused/,
  );
  assert.equal(during, 8);
  assert.equal(store.view().count, 7);
});

const sheet = { topic: "Optics", questions: [{ prompt: "Find f" }] };
const shown: SheetState = {
  sheet,
  sheetId: "job-1",
  url: "blob:old",
  pdfFailed: true,
  attempt: 2,
  pdfJob: "pdf-1",
};

test("a failed worksheet request rolls back to the previous worksheet, PDF and retry", async () => {
  const store = createStore(shown);
  await assert.rejects(
    optimistically(store, requested, async () => {
      assert.deepEqual(store.view(), NO_SHEET);
      throw Error("Worksheet unavailable");
    }),
  );
  assert.deepEqual(store.view(), shown);
});

test("a received worksheet replaces the previous one and starts a fresh PDF attempt", () => {
  const revoked: string[] = [];
  const store = createStore(shown, (_, confirmed, previous) => {
    if (previous.url && previous.url !== confirmed.url)
      revoked.push(previous.url);
  });
  const id = store.apply(requested);
  assert.deepEqual(revoked, []);
  const next = { topic: "Waves", questions: [{ prompt: "Find λ" }] };
  store.commit(id, received(next, "job-2"));
  assert.deepEqual(store.view(), {
    ...NO_SHEET,
    sheet: next,
    sheetId: "job-2",
  });
  assert.deepEqual(revoked, ["blob:old"]);
});

test("Retry PDF hides while the export runs and returns with a new attempt on failure", () => {
  const store = createStore({ ...shown, url: "" });
  const id = store.apply(sheetExporting);
  assert.equal(store.view().pdfFailed, false);
  store.set(pdfJobFor("pdf-2"));
  store.rollback(id);
  store.set(sheetExportFailed);
  assert.equal(store.view().pdfFailed, true);
  assert.equal(store.view().attempt, 3);
  assert.equal(store.view().pdfJob, "pdf-2");
  const again = store.apply(sheetExporting);
  store.commit(again, exported("blob:new"));
  assert.deepEqual(
    [store.view().pdfFailed, store.view().url],
    [false, "blob:new"],
  );
});

const grading: GradingState = {
  results: startResults([
    { label: "Question 1", answer: "v = u + at" },
    { label: "Question 2", answer: "" },
  ]),
  pdfFailed: false,
};

test("Retry grading shows the question as waiting and rolls back when the backend refuses", async () => {
  const before = createStore(grading);
  before.set(failed(0, "The grading limit was reached."));
  const failedView = before.view();
  await assert.rejects(
    optimistically(before, queued(0), async () => {
      assert.equal(before.view().results[0].state, "queued");
      assert.equal(before.view().results[0].error, undefined);
      throw Error("refused");
    }),
  );
  assert.deepEqual(before.view(), failedView);
  assert.equal(before.view().results[1].state, "blank");
});

test("an accepted grading job is confirmed and later status comes from the backend", () => {
  const store = createStore(grading);
  const id = store.apply(queued(0));
  store.commit(id);
  assert.equal(store.confirmed().results[0].state, "queued");
  store.set(patchResult(0, { state: "graded", feedback: "Correct." }));
  const [first] = store.view().results;
  assert.deepEqual(
    [first.state, first.feedback, first.error],
    ["graded", "Correct.", undefined],
  );
});

test("the grading Retry PDF hides while exporting and returns on failure", () => {
  const store = createStore({ ...grading, pdfFailed: true });
  const id = store.apply(exporting);
  assert.equal(store.view().pdfFailed, false);
  store.rollback(id);
  assert.equal(store.view().pdfFailed, true);
  store.set(exportFailed);
  const again = store.apply(exporting);
  store.commit(again);
  assert.equal(store.view().pdfFailed, false);
});
