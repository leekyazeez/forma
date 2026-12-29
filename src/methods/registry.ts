import { record, ValidationError } from "../validation.ts";
import { deurenberg } from "./deurenberg.ts";
import { jacksonPollock3 } from "./jacksonPollock3.ts";
import { navy } from "./navy.ts";

export const methodRegistry = {
  [navy.id]: navy,
  [deurenberg.id]: deurenberg,
  [jacksonPollock3.id]: jacksonPollock3,
} as const;

export type Method = keyof typeof methodRegistry;
type Definition = (typeof methodRegistry)[Method];
export type MeasurementInput = ReturnType<Definition["parse"]>;

export function resolveMethod(method: unknown): Definition {
  if (typeof method !== "string" || !Object.hasOwn(methodRegistry, method)) {
    const options = Object.keys(methodRegistry).join(", ");
    throw new ValidationError(`Unknown body fat method. Choose one of ${options}.`);
  }
  return methodRegistry[method as Method];
}

export function calculateBodyFat(input: MeasurementInput): number {
  const { method, rawInputs } = record(input, "Measurement");
  return resolveMethod(method).evaluate(rawInputs).bodyFatPercentage;
}

/** Returns the first input error, or null if the calculation would succeed. */
export function validateInputs(method: unknown, rawInputs: unknown): string | null {
  try {
    resolveMethod(method).evaluate(rawInputs);
    return null;
  } catch (error) {
    if (error instanceof ValidationError) return error.message;
    throw error;
  }
}
