import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateBodyFat, createEntry, methodRegistry, validateInputs, type MeasurementInput,
} from "../src/index.ts";

// Independent decimal calculations. Navy uses the inch equations with intercepts
// +36.76 and -78.387. JP3 uses densities 1.0676965 and 1.0469681 g/cm³.
const references: Array<MeasurementInput & { expected: number }> = [
  {
    method: "navy",
    rawInputs: { sex: "male", heightCm: 180, waistCm: 90, neckCm: 40 },
    expected: 18.462079,
  },
  {
    method: "navy",
    rawInputs: { sex: "female", heightCm: 165, waistCm: 75, neckCm: 33, hipsCm: 98 },
    expected: 28.734015,
  },
  {
    method: "deurenberg",
    rawInputs: { sex: "male", heightCm: 180, weightKg: 81, age: 30 },
    expected: 20.7,
  },
  {
    method: "deurenberg",
    rawInputs: { sex: "female", heightCm: 165, weightKg: 62, age: 35 },
    expected: 29.977824,
  },
  {
    method: "jacksonPollock3",
    rawInputs: { sex: "male", skinfoldSumMm: 45, age: 30 },
    expected: 13.614894,
  },
  {
    method: "jacksonPollock3",
    rawInputs: { sex: "female", skinfoldSumMm: 55, age: 35 },
    expected: 22.793775,
  },
];

for (const input of references) {
  test(`${input.method} matches the ${input.rawInputs.sex} reference`, () => {
    const { method, rawInputs, expected } = input;
    Object.freeze(rawInputs);
    assert.equal(validateInputs(method, rawInputs), null);
    const actual = calculateBodyFat(input);
    // Compare unrounded results to six decimals, well inside 0.2 percentage points.
    assert.ok(Math.abs(actual - expected) <= 1e-6, `Expected ${expected}%, got ${actual}%`);
    const entry = createEntry({ ...input, timestamp: "2026-04-10T10:00:00Z", id: "ref" });
    assert.equal(entry.bodyFatPercentage, actual);
    assert.deepEqual(entry.rawInputs, rawInputs);
  });
}

test("Navy uses the same metric calculation for both systems and sexes", () => {
  const { calculate } = methodRegistry.navy;
  const male = calculate({ sex: "male", heightIn: 70, waistIn: 35, neckIn: 15 });
  const female = calculate({ sex: "female", heightIn: 64, waistIn: 28, neckIn: 13, hipsIn: 38 });
  const metricMale = calculate({ sex: "male", heightCm: 177.8, waistCm: 88.9, neckCm: 38.1 });
  const metricFemale = calculate({
    sex: "female", heightCm: 162.56, waistCm: 71.12, neckCm: 33.02, hipsCm: 96.52,
  });
  assert.ok(Math.abs(male - metricMale) < 1e-10);
  assert.ok(Math.abs(female - metricFemale) < 1e-10);
});

test("Deurenberg normalizes inches and pounds without premature rounding", () => {
  const { calculate } = methodRegistry.deurenberg;
  const imperial = calculate({ sex: "female", heightIn: 65, weightLb: 135, age: 35 });
  const metric = calculate({ sex: "female", heightCm: 165.1, weightKg: 61.23496995, age: 35 });
  assert.ok(Math.abs(imperial - metric) < 1e-10);
});
