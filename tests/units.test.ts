import assert from "node:assert/strict";
import test from "node:test";
import {
  cmToInches, inchesToCm, inchesToMm, kgToPounds, mmToInches, poundsToKg, ValidationError,
} from "../src/index.ts";

for (const [toMetric, fromMetric, imperial, metric] of [
  [inchesToCm, cmToInches, 72, 182.88],
  [poundsToKg, kgToPounds, 150, 68.0388555],
  [inchesToMm, mmToInches, 1.5, 38.1],
] as const) {
  test(`${toMetric.name} and ${fromMetric.name} match known values and round-trip`, () => {
    assert.ok(Math.abs(toMetric(imperial) - metric) < 1e-10);
    assert.ok(Math.abs(fromMetric(metric) - imperial) < 1e-10);
    assert.ok(Math.abs(fromMetric(toMetric(1.23456)) - 1.23456) < 1e-12);
  });
  test(`${toMetric.name} and ${fromMetric.name} reject invalid measurements`, () => {
    for (const value of [0, -1, NaN, Infinity, -Infinity]) {
      assert.throws(() => toMetric(value), ValidationError);
      assert.throws(() => fromMetric(value), ValidationError);
    }
  });
}
