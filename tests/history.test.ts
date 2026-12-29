import assert from "node:assert/strict";
import test from "node:test";
import { createEntry } from "../src/entry.ts";
import { getDailyRanges, groupByMethod } from "../src/history.ts";

const navy = createEntry({
  id: "A",
  timestamp: "2026-04-10T13:00:00Z",
  method: "navy",
  rawInputs: { sex: "male", heightCm: 180, neckCm: 40, waistCm: 90 },
});
const repeatNavy = createEntry({
  id: "B",
  timestamp: "2026-04-10T18:30:00Z",
  method: "navy",
  rawInputs: { sex: "male", heightCm: 180, neckCm: 40, waistCm: 100 },
});
const bmi = createEntry({
  id: "C",
  timestamp: "2026-04-10T22:00:00Z",
  method: "deurenberg",
  rawInputs: { sex: "male", heightCm: 180, weightKg: 81, age: 30 },
});
const skinfold = createEntry({
  id: "D",
  timestamp: "2026-04-11T01:30:00Z",
  method: "jacksonPollock3",
  rawInputs: { sex: "male", skinfoldSumMm: 45, age: 30 },
});

test("method groups preserve input order and include empty series", () => {
  const entries = Object.freeze([repeatNavy, bmi, navy]);
  assert.deepEqual(groupByMethod(entries), {
    navy: [repeatNavy, navy],
    deurenberg: [bmi],
    jacksonPollock3: [],
  });
});

test("only days with multiple distinct methods qualify", () => {
  assert.deepEqual(getDailyRanges([]), []);
  assert.deepEqual(getDailyRanges([navy, repeatNavy, skinfold]), []);
});

test("ranges use all readings, respect timestamp offsets and sort by day", () => {
  const laterBmi = { ...bmi, id: "E", timestamp: "2026-04-10T23:45:00-04:00" };
  assert.deepEqual(getDailyRanges([laterBmi, skinfold, bmi, repeatNavy, navy]), [
    { day: "2026-04-10", min: navy.bodyFatPercentage, max: repeatNavy.bodyFatPercentage },
    { day: "2026-04-11", min: skinfold.bodyFatPercentage, max: laterBmi.bodyFatPercentage },
  ]);
});

test("the requested time zone determines the calendar day", () => {
  assert.deepEqual(getDailyRanges([bmi, skinfold]), []);
  assert.deepEqual(getDailyRanges([bmi, skinfold], "America/New_York"), [
    { day: "2026-04-10", min: skinfold.bodyFatPercentage, max: bmi.bodyFatPercentage },
  ]);
});
