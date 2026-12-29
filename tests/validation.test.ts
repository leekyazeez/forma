import assert from "node:assert/strict";
import test from "node:test";
import { methodRegistry, validateInputs, ValidationError } from "../src/index.ts";

const navy = { sex: "male", heightCm: 180, neckCm: 40, waistCm: 90 } as const;
const bmi = { sex: "female", heightCm: 165, weightKg: 62, age: 35 } as const;
const folds = { sex: "male", age: 30, skinfoldSumMm: 45 } as const;

test("all methods reject missing inputs and invalid sex values", () => {
  for (const [method, inputs] of Object.entries({ navy, deurenberg: bmi, jacksonPollock3: folds })) {
    for (const value of [null, 42, undefined, []]) {
      assert.match(validateInputs(method, value)!, /inputs must be an object/i);
    }
    for (const sex of [undefined, "other", 1, null]) {
      assert.match(validateInputs(method, { ...inputs, sex })!, /sex.*male.*female/i);
    }
  }
  for (const method of ["unknown", "toString", "__proto__", null]) {
    assert.match(validateInputs(method, navy)!, /unknown body fat method/i);
  }
});

test("each numeric field rejects nonpositive, nonfinite, missing and non-number values", () => {
  const inputsByMethod = {
    navy: { ...navy, sex: "female", hipsCm: 98 },
    deurenberg: bmi,
    jacksonPollock3: folds,
  };
  for (const [method, inputs] of Object.entries(inputsByMethod)) {
    for (const name of Object.keys(inputs).filter((field) => field !== "sex")) {
      for (const value of [0, -1, NaN, Infinity, -Infinity, undefined, null, "70"]) {
        const error = validateInputs(method, { ...inputs, [name]: value });
        assert.match(error!, new RegExp(name + ".*finite number greater than zero"));
      }
    }
  }
});

test("Navy requires a waist larger than the neck even when hips are present", () => {
  for (const waistCm of [39, 40]) {
    assert.throws(() => methodRegistry.navy.calculate({ ...navy, waistCm }), /waist.*greater.*neck/i);
    assert.match(validateInputs("navy", { ...navy, sex: "female", hipsCm: 98, waistCm })!, /waist.*neck/i);
  }
  assert.match(validateInputs("navy", { sex: "male", heightIn: 70, neckIn: 15, waistIn: 15 })!, /waist.*neck/i);
});

test("female Navy requires hips in the same units as the other measurements", () => {
  assert.match(validateInputs("navy", { ...navy, sex: "female" })!, /hipsCm/);
  const imperial = { sex: "female", heightIn: 65, neckIn: 13, waistIn: 29 };
  assert.match(validateInputs("navy", { ...imperial, hipsCm: 98 })!, /hipsIn/);
  assert.match(validateInputs("navy", { ...imperial, hipsIn: 0 })!, /hipsIn/);
  assert.match(validateInputs("deurenberg", { ...bmi, weightLb: 136 })!, /unexpected.*weightLb/i);
});

test("age checks match the selected equations and require whole years", () => {
  assert.match(validateInputs("deurenberg", { ...bmi, age: 15 })!, /at least 16/);
  assert.equal(validateInputs("deurenberg", { ...bmi, age: 16 }), null);
  assert.match(validateInputs("jacksonPollock3", { ...folds, age: 17 })!, /at least 18/);
  assert.equal(validateInputs("jacksonPollock3", { ...folds, age: 18 }), null);
  assert.match(validateInputs("deurenberg", { ...bmi, age: 35.5 })!, /whole years/);
});

test("impossible estimates fail validation instead of being clamped", () => {
  assert.match(validateInputs("navy", { ...navy, waistCm: 41 })!, /percentage/i);
  assert.match(validateInputs("deurenberg", { ...bmi, weightKg: 400 })!, /below 100/);
  assert.match(validateInputs("jacksonPollock3", { ...folds, skinfoldSumMm: 1 })!, /percentage/i);
  assert.throws(() => methodRegistry.deurenberg.calculate({ ...bmi, weightKg: 400 }), ValidationError);
});

test("skinfold sums beyond the increasing branch of either equation are rejected", () => {
  assert.match(validateInputs("jacksonPollock3", { ...folds, skinfoldSumMm: 259 })!, /skinfold sum/i);
  assert.match(validateInputs("jacksonPollock3", {
    ...folds, sex: "female", skinfoldSumMm: 216,
  })!, /skinfold sum/i);
});
