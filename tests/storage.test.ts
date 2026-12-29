import assert from "node:assert/strict";
import test from "node:test";
import { createEntry } from "../src/entry.ts";
import { createMeasurementStore } from "../src/storage.ts";

const draft = {
  id: "a",
  timestamp: "2026-01-01T10:00:00Z",
  method: "navy",
  rawInputs: { sex: "male", heightCm: 180, neckCm: 40, waistCm: 90 },
} as const;
const key = "body-fat:measurements:v1";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (name: string) => values.get(name) ?? null,
    setItem(name: string, value: string) {
      values.set(name, value);
    },
  };
}

test("saves a calculated entry and reloads the full record in a new store", async () => {
  const storage = memoryStorage();
  const store = createMeasurementStore(storage);
  assert.deepEqual(await store.list(), []);
  const rawInputs = { ...draft.rawInputs, waistCm: 90 };
  const saving = store.save({ ...draft, rawInputs });
  rawInputs.waistCm = 100;
  const saved = await saving;
  assert.deepEqual(saved, createEntry(draft));
  const reopened = createMeasurementStore(storage);
  assert.deepEqual(await reopened.list(), [saved]);
  assert.equal(await reopened.remove("unknown"), false);
  assert.equal(await reopened.remove(saved.id), true);
  assert.deepEqual(await store.list(), []);
});

test("preserves the original percentage and raw inputs when formulas change", async () => {
  const storage = memoryStorage();
  const previous = { ...draft, bodyFatPercentage: 17.357 };
  storage.setItem(key, JSON.stringify([previous]));
  const store = createMeasurementStore(storage);
  const next = await store.save({ ...draft, id: "b" });
  assert.deepEqual(await store.list(), [previous, next]);
});

test("rejects duplicate IDs and invalid inputs without changing saved entries", async () => {
  const store = createMeasurementStore(memoryStorage());
  const original = await store.save(draft);
  await assert.rejects(store.save(draft), /ID already exists/);
  await assert.rejects(
    store.save({ ...draft, id: "b", rawInputs: { ...draft.rawInputs, neckCm: 0 } }),
  );
  assert.deepEqual(await store.list(), [original]);
});

test("never overwrites unreadable, malformed, or duplicate records", async () => {
  const entry = createEntry(draft);
  for (const text of ["{", "{}", "[{}]", JSON.stringify([entry, entry])]) {
    const storage = memoryStorage();
    storage.setItem(key, text);
    const store = createMeasurementStore(storage);
    await assert.rejects(store.list());
    await assert.rejects(store.save({ ...draft, id: "b" }));
    await assert.rejects(store.remove("a"));
    assert.equal(storage.getItem(key), text);
  }
});

test("serializes concurrent async changes and recovers after a failed write", async () => {
  const storage = memoryStorage();
  let fail = true;
  const store = createMeasurementStore({
    getItem: async (name) => storage.getItem(name),
    async setItem(name, value) {
      if (fail) throw new Error("Out of space");
      storage.setItem(name, value);
    },
  });
  await assert.rejects(store.save(draft), /Out of space/);
  fail = false;
  const [, second, removed, listed] = await Promise.all([
    store.save(draft),
    store.save({ ...draft, id: "b" }),
    store.remove("a"),
    store.list(),
  ]);
  assert.equal(removed, true);
  assert.deepEqual(listed, [second]);
});

test("concurrent saves from separate stores sharing an adapter both persist", async () => {
  const storage = memoryStorage();
  const first = createMeasurementStore(storage);
  const second = createMeasurementStore(storage);
  const entries = await Promise.all([
    first.save(draft),
    second.save({ ...draft, id: "b" }),
  ]);
  assert.deepEqual(await first.list(), entries);
});
