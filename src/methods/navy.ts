import { inchesToCm } from "../units.ts";
import { measurements, readSex, record, ValidationError } from "../validation.ts";
import { defineMethod } from "./defineMethod.ts";

type MetricTape = { heightCm: number; neckCm: number; waistCm: number };
type ImperialTape = { heightIn: number; neckIn: number; waistIn: number };

export type NavyInputs =
  | ({ sex: "male" } & (MetricTape | ImperialTape))
  | ({ sex: "female" } & (MetricTape & { hipsCm: number } | ImperialTape & { hipsIn: number }));

function parseNavy(value: unknown): NavyInputs {
  const raw = record(value, "Navy inputs");
  const sex = readSex(raw.sex);
  let inputs: NavyInputs;
  if ("heightIn" in raw) {
    inputs = sex === "female"
      ? { sex, ...measurements(raw, "heightIn", "neckIn", "waistIn", "hipsIn") }
      : { sex, ...measurements(raw, "heightIn", "neckIn", "waistIn") };
  } else {
    inputs = sex === "female"
      ? { sex, ...measurements(raw, "heightCm", "neckCm", "waistCm", "hipsCm") }
      : { sex, ...measurements(raw, "heightCm", "neckCm", "waistCm") };
  }
  if ("waistIn" in inputs ? inputs.waistIn <= inputs.neckIn : inputs.waistCm <= inputs.neckCm) {
    throw new ValidationError(
      "Waist must be greater than neck circumference.", "waistIn" in inputs ? "waistIn" : "waistCm",
    );
  }
  return inputs;
}

function estimate(inputs: NavyInputs): number {
  const height = "heightCm" in inputs ? inputs.heightCm : inchesToCm(inputs.heightIn);
  const neck = "neckCm" in inputs ? inputs.neckCm : inchesToCm(inputs.neckIn);
  const waist = "waistCm" in inputs ? inputs.waistCm : inchesToCm(inputs.waistIn);

  // Direct Navy percentage equations. For lengths in cm, the intercept is
  // the inch intercept minus (circumference coefficient - height coefficient) * log10(2.54).
  if (inputs.sex === "male") {
    return 86.01 * Math.log10(waist - neck) - 70.041 * Math.log10(height) + 30.295210379296204;
  }
  const hips = "hipsCm" in inputs ? inputs.hipsCm : inchesToCm(inputs.hipsIn);
  return 163.205 * Math.log10(waist + hips - neck) - 97.684 * Math.log10(height) - 104.91210994665497;
}

export const navy = defineMethod("navy", "U.S. Navy tape", parseNavy, estimate);
