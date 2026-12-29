import assert from "node:assert/strict";
import test from "node:test";
import { calculateBodyComposition, compareEntries, entryMetrics, goalProgress, parseEntry, poundsToKg, kgToPounds } from "../src/index.ts";

const a = parseEntry({ id: "a", timestamp: "2026-05-01T12:00:00Z", method: "navy", bodyFatPercentage: 25,
  rawInputs: { sex: "male", heightIn: 70, waistIn: 36, neckIn: 15, weightLb: 160 } });
const b = parseEntry({ id: "b", timestamp: "2026-05-06T12:00:00Z", method: "navy", bodyFatPercentage: 20,
  rawInputs: { sex: "male", heightCm: 180, waistCm: 88, neckCm: 38, weightKg: 70 } });

test("composition uses stored percentage and full precision metric or imperial mass", () => {
  assert.deepEqual(calculateBodyComposition(80, 22.5), { fatMassKg: 18, leanMassKg: 62 });
  assert.equal(kgToPounds(entryMetrics(a).fatMassKg!), 40);
  assert.equal(kgToPounds(entryMetrics(a).leanMassKg!), 120);
  for (const n of [0, -1, NaN, Infinity]) assert.throws(() => calculateBodyComposition(n, 20));
  assert.throws(() => calculateBodyComposition(80, 101));
});

test("chronological deltas use common units before rounding", () => {
  const result = compareEntries(b, a);
  assert.equal(result.days, 5);
  assert.equal(result.differentMethods, false);
  assert.equal(result.delta("bodyFatPercentage"), -5);
  assert.equal(result.delta("weightKg"), 70 - poundsToKg(160));
  assert.equal(result.delta("waistCm"), 88 - 36 * 2.54);
  assert.ok(Math.abs(result.delta("leanMassKg")! - (56 - poundsToKg(120))) < 1e-10);
});

test("cross-method comparisons omit missing values", () => {
  const c = parseEntry({ ...b, id: "c", method: "jacksonPollock3", rawInputs: { sex: "male", age: 27, skinfoldSumMm: 50 } });
  const result = compareEntries(b, c);
  assert.equal(result.days, 0);
  assert.ok(result.differentMethods);
  assert.equal(result.delta("waistCm"), undefined);
  assert.equal(result.delta("fatMassKg"), undefined);
  assert.equal(result.delta("bodyFatPercentage"), 0);
});

test("progress supports both directions and clamps at endpoints", () => {
  assert.equal(goalProgress(90, 85, 80), 0.5);
  assert.equal(goalProgress(15, 17, 19), 0.5);
  assert.equal(goalProgress(20, 12, 15), 1);
  assert.equal(goalProgress(20, 22, 15), 0);
  assert.equal(goalProgress(20, 20, 20), 1);
});

test("invalid checklist or supplementary weight cannot enter history", () => {
  for (const extra of [{ checklist: { morning: true } }, { weightLb: -5 }, { weightKg: 72 }]) {
    assert.throws(() => parseEntry({ ...a, rawInputs: { ...a.rawInputs, ...extra } }));
  }
});
