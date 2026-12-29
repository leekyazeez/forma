import { checkAge, measurements, readSex, record, type Sex, ValidationError } from "../validation.ts";
import { defineMethod } from "./defineMethod.ts";

export interface JacksonPollock3Inputs {
  sex: Sex;
  age: number;
  /** Chest, abdomen, thigh for men. Triceps, suprailiac, thigh for women. */
  skinfoldSumMm: number;
}

const coefficients = {
  male: { intercept: 1.10938, linear: 0.0008267, quadratic: 0.0000016, perYear: 0.0002574 },
  female: { intercept: 1.0994921, linear: 0.0009929, quadratic: 0.0000023, perYear: 0.0001392 },
};

function parseSkinfolds(value: unknown): JacksonPollock3Inputs {
  const raw = record(value, "Jackson-Pollock inputs");
  const sex = readSex(raw.sex);
  const measures = measurements(raw, "age", "skinfoldSumMm");
  checkAge(measures.age, 18);
  // Beyond the vertex of each density curve, a larger sum would predict less fat.
  const { linear, quadratic } = coefficients[sex];
  if (measures.skinfoldSumMm > linear / (2 * quadratic)) {
    throw new ValidationError(
      "Skinfold sum is too high for this formula. Check the three readings in mm.", "skinfoldSumMm",
    );
  }
  return { sex, ...measures };
}

function estimate({ sex, age, skinfoldSumMm: sum }: JacksonPollock3Inputs): number {
  const { intercept, linear, quadratic, perYear } = coefficients[sex];
  const density = intercept - linear * sum + quadratic * sum ** 2 - perYear * age;
  // Siri conversion from body density (g/cm³) to percent fat.
  return 495 / density - 450;
}

export const jacksonPollock3 = defineMethod(
  "jacksonPollock3", "Jackson-Pollock 3-site", parseSkinfolds, estimate,
);
