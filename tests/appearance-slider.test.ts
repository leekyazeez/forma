import assert from "node:assert/strict";
import test from "node:test";
import { parsePreferences } from "../mobile/preferences.ts";
import { exportBackup, parseBackup } from "../mobile/backup.ts";
import { horizontalDrag, revealFraction } from "../mobile/slider.ts";

test("legacy preferences and backups still work and new backups retain appearance", () => {
  const prefs = { primaryMethod: "navy", units: "metric" } as const;
  assert.deepEqual(parsePreferences(prefs), prefs);
  assert.equal(parseBackup(exportBackup([], prefs)).preferences.appearance, undefined);
  for (const appearance of ["system", "light", "dark"] as const) {
    assert.equal(parseBackup(exportBackup([], { ...prefs, appearance })).preferences.appearance, appearance);
  }
  assert.throws(() => parsePreferences({ ...prefs, appearance: "gray" }), /appearance/);
});

test("only deliberate horizontal motion captures the handle", () => {
  assert.equal(horizontalDrag(2, 1), false);
  assert.equal(horizontalDrag(10, -12), false);
  assert.equal(horizontalDrag(-8, 8), false);
  assert.equal(horizontalDrag(-8, 2), true);
  assert.equal(horizontalDrag(5, -2), true);
});

test("slider uses the gesture start fraction and clamps to both edges", () => {
  assert.equal(revealFraction(0.5, 0, 300), 0.5);
  assert.equal(revealFraction(0.5, -200, 300), 0);
  assert.equal(revealFraction(0.5, 250, 300), 1);
  assert.equal(revealFraction(1, -75, 300), 0.75);
  assert.equal(revealFraction(0.75, 120, 0), 0.75);
});
