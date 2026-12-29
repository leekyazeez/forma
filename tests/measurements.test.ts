import assert from "node:assert/strict";
import test from "node:test";
import {
  convertFormValues, evaluateForm, fieldsFor, normalizeInputs, summarizeInputs,
} from "../mobile/measurements.ts";
import { calculateBodyFat, type Method } from "../src/index.ts";

test("active fields include optional weight for tape and skinfold", () => {
  const keys = (method: Method, sex: "male" | "female") =>
    fieldsFor(method, sex, "imperial").map(({ key, unit }) => `${key}:${unit}`);
  assert.deepEqual(keys("navy", "male"), ["height:in", "waist:in", "neck:in", "weight:lb"]);
  assert.deepEqual(keys("navy", "female"), [...keys("navy", "male").slice(0, -1), "hips:in", "weight:lb"]);
  for (const sex of ["male", "female"] as const) {
    assert.deepEqual(keys("deurenberg", sex), ["height:in", "weight:lb", "age:yr"]);
    assert.deepEqual(keys("jacksonPollock3", sex), ["skinfoldSum:mm", "age:yr", "weight:lb"]);
  }
  const values = { height: "180", waist: "90", neck: "40", hips: "", age: "1" };
  const result = evaluateForm("navy", "male", "metric", values);
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.input?.rawInputs, { sex: "male", heightCm: 180, waistCm: 90, neckCm: 40 });
  assert.ok(Math.abs(result.estimate! - 18.462079) < 1e-6);
  assert.match(evaluateForm("navy", "female", "metric", values).errors.hips!, /hips/);
});

test("invalid fields return inline messages and no estimate", () => {
  const result = evaluateForm("deurenberg", "male", "metric", {
    height: "  ", weight: "-32", age: "3years",
  });
  assert.deepEqual(Object.keys(result.errors).sort(), ["age", "height", "weight"]);
  assert.equal(result.estimate, undefined);
  assert.equal(result.input, undefined);
  for (const value of ["0", "0x40", "2..5", "1,2,3", "Infinity"]) {
    assert.ok(evaluateForm("deurenberg", "female", "metric", {
      height: "165", weight: value, age: "30",
    }).errors.weight);
  }
});

test("core validation reaches the right field, with whole-result errors kept separate", () => {
  for (const units of ["metric", "imperial"] as const) {
    const result = evaluateForm("navy", "female", units, {
      height: "165", waist: "37", neck: "37", hips: "95",
    });
    assert.match(result.errors.waist!, /greater than neck/);
    assert.match(evaluateForm("jacksonPollock3", "male", units, {
      age: "17", skinfoldSum: "45",
    }).errors.age!, /at least 18/);
    assert.match(evaluateForm("jacksonPollock3", "female", units, {
      age: "25", skinfoldSum: "216",
    }).errors.skinfoldSum!, /too high/);
  }
  const result = evaluateForm("deurenberg", "male", "metric", {
    height: "180", weight: "500", age: "30",
  });
  assert.match(result.error!, /percentage/i);
  assert.equal(result.estimate, undefined);
});

test("unit switches convert all lengths and weights and keep age, mm, and incomplete text", () => {
  const values = Object.freeze({
    height: "70", weight: "135", waist: "32,5", neck: "15", hips: "38", age: "31", skinfoldSum: "55",
  });
  const metric = convertFormValues(values, "imperial", "metric");
  assert.deepEqual(metric, {
    height: "177.8", weight: "61.235", waist: "82.55", neck: "38.1", hips: "96.52", age: "31", skinfoldSum: "55",
  });
  const imperial = convertFormValues(metric, "metric", "imperial");
  assert.deepEqual(imperial, { ...values, waist: "32.5" });
  const pending = { height: "", waist: ".", weight: "-1", neck: "bad" };
  assert.deepEqual(convertFormValues(pending, "metric", "imperial"), pending);
  assert.deepEqual(convertFormValues(values, "imperial", "imperial"), values);
});

test("metric persistence preserves precision without changing original imperial readings", () => {
  const bmi = evaluateForm("deurenberg", "female", "imperial", { height: "65", weight: "135", age: "35" });
  assert.ok(bmi.input);
  const metric = normalizeInputs(bmi.input);
  assert.deepEqual(metric.rawInputs, { sex: "female", heightCm: 165.1, weightKg: 61.23496995, age: 35 });
  assert.deepEqual(bmi.input.rawInputs, { sex: "female", heightIn: 65, weightLb: 135, age: 35 });
  assert.equal(calculateBodyFat(metric), bmi.estimate);
  assert.equal(summarizeInputs(metric, "imperial"), "65 in · 135 lb · 35 yr");
  assert.equal(summarizeInputs(bmi.input, "metric"), "165.1 cm · 61.23 kg · 35 yr");
});

test("Navy history labels each site and supports comma decimals", () => {
  const result = evaluateForm("navy", "female", "imperial", {
    height: "65", waist: "28,5", neck: "13", hips: "38",
  });
  assert.ok(result.input);
  const metric = normalizeInputs(result.input);
  assert.equal(calculateBodyFat(metric), result.estimate);
  assert.equal(summarizeInputs(metric, "imperial"), "Height 65 in · Waist 28.5 in · Neck 13 in · Hips 38 in");
  assert.equal(summarizeInputs(result.input, "metric"), "Height 165.1 cm · Waist 72.39 cm · Neck 33.02 cm · Hips 96.52 cm");
});

test("skinfold history and storage keep the sum in mm for either preference", () => {
  const result = evaluateForm("jacksonPollock3", "female", "imperial", { skinfoldSum: "55", age: "35" });
  assert.ok(result.input);
  assert.deepEqual(normalizeInputs(result.input), result.input);
  assert.equal(summarizeInputs(result.input, "metric"), "55 mm · 35 yr");
  assert.equal(summarizeInputs(result.input, "imperial"), "55 mm · 35 yr");
});
