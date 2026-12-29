import { inchesToCm, poundsToKg } from "../units.ts";
import { checkAge, measurements, readSex, record, type Sex } from "../validation.ts";
import { defineMethod } from "./defineMethod.ts";

export type DeurenbergInputs = { sex: Sex; age: number } & (
  | { heightCm: number; weightKg: number }
  | { heightIn: number; weightLb: number }
);

function parseDeurenberg(value: unknown): DeurenbergInputs {
  const raw = record(value, "Deurenberg inputs");
  const sex = readSex(raw.sex);
  const measures = "heightIn" in raw
    ? measurements(raw, "heightIn", "weightLb", "age")
    : measurements(raw, "heightCm", "weightKg", "age");
  // Deurenberg uses a different equation in children aged 15 or younger.
  checkAge(measures.age, 16);
  return { sex, ...measures };
}

function estimate(inputs: DeurenbergInputs): number {
  const heightCm = "heightCm" in inputs ? inputs.heightCm : inchesToCm(inputs.heightIn);
  const weightKg = "weightKg" in inputs ? inputs.weightKg : poundsToKg(inputs.weightLb);
  const bmi = weightKg / (heightCm / 100) ** 2;
  return 1.2 * bmi + 0.23 * inputs.age - (inputs.sex === "male" ? 10.8 : 0) - 5.4;
}

export const deurenberg = defineMethod("deurenberg", "Deurenberg BMI", parseDeurenberg, estimate);
