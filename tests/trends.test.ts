import assert from "node:assert/strict";
import test from "node:test";
import { createEntry } from "../src/index.ts";
import { trendRows } from "../mobile/trends.ts";

const a = createEntry({
  id: "a", timestamp: "2026-05-01T09:00:00Z", method: "navy",
  rawInputs: { sex: "male", heightCm: 180, neckCm: 40, waistCm: 90 },
});
const b = createEntry({
  id: "b", timestamp: "2026-05-01T10:00:00Z", method: "deurenberg",
  rawInputs: { sex: "male", heightCm: 180, weightKg: 81, age: 30 },
});
const c = createEntry({
  id: "c", timestamp: "2026-05-03T11:00:00Z", method: "navy",
  rawInputs: { sex: "male", heightCm: 180, neckCm: 40, waistCm: 88 },
});

test("interleaved logs produce distinct, time-ordered series with gaps for other methods", () => {
  const rows = trendRows([c, b, a], ["navy", "deurenberg", "jacksonPollock3"]);
  assert.deepEqual(rows.map(row => row.time.toISOString().slice(0, 19)), [a, b, c].map(e => e.timestamp.slice(0, 19)));
  assert.deepEqual(rows.map(r => r.navy), [a.bodyFatPercentage, null, c.bodyFatPercentage]);
  assert.deepEqual(rows.map(r => r.deurenberg), [null, b.bodyFatPercentage, null]);
  assert.ok(rows.every(r => r.jacksonPollock3 === null));
});

test("method and date filters keep each recorded value including simultaneous readings", () => {
  assert.deepEqual(trendRows([a, b, c], ["navy"], Date.parse(b.timestamp)).map(r => r.navy), [c.bodyFatPercentage]);
  assert.equal(trendRows([a, b], ["jacksonPollock3"]).length, 0);
  assert.equal(trendRows([a, { ...b, timestamp: a.timestamp }], ["navy", "deurenberg"]).length, 2);
});
