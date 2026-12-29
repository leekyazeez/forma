import test from "node:test";
import assert from "node:assert/strict";
import { feetInchesToCm, cmToFeetInches, ValidationError } from "../src/index.ts";
import { editHeight, emptyHeight, imperialHeight } from "../mobile/height.ts";
import { guidesFor } from "../mobile/guides.ts";

test("imperial height conversions carry rounded inches", () => {
  assert.equal(feetInchesToCm(5, 5), 165.1);
  assert.equal(feetInchesToCm(2, 0), 60.96);
  assert.equal(feetInchesToCm(8, 11.9), 107.9 * 2.54);
  assert.deepEqual(cmToFeetInches(180), { feet: 5, inches: 10.9 });
  assert.deepEqual(cmToFeetInches(71.96 * 2.54), { feet: 6, inches: 0 });
});

test("invalid feet and inches are rejected individually", () => {
  for (const feet of [1, 9, 5.5, NaN, Infinity]) assert.throws(() => feetInchesToCm(feet, 0), /feet/);
  for (const inches of [-1, 11.91, 12, Infinity, NaN]) assert.throws(() => feetInchesToCm(5, inches), /inches/);
  assert.throws(() => cmToFeetInches(0), ValidationError);
});

test("height drafts retain original precision and incomplete input", () => {
  const draft = editHeight(emptyHeight, "cm", "180.03");
  assert.equal(draft.cm, "180.03");
  assert.equal(imperialHeight(draft).total, 180.03 / 2.54);
  const partial = editHeight(emptyHeight, "feet", "5");
  assert.equal(partial.cm, "");
  assert.equal(editHeight(partial, "inches", "0").cm, "152.4");
  assert.equal(editHeight(partial, "inches", "4,5").cm, "163.83");
});

test("guide sites match sex and method", () => {
  for (const sex of ["male", "female"] as const) {
    assert.deepEqual(guidesFor("jacksonPollock3", sex, "skinfoldSum").map(g => g.siteKey),
      sex === "male" ? ["chest", "abdomen", "thigh"] : ["triceps", "suprailiac", "thigh"]);
    assert.equal(guidesFor("navy", sex, "waist")[0]?.siteKey, sex + "Waist");
    assert.equal(guidesFor("navy", sex, "hips").length, sex === "female" ? 1 : 0);
  }
});
