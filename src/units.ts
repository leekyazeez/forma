import { positive, ValidationError } from "./validation.ts";

const CM_PER_INCH = 2.54;
const KG_PER_POUND = 0.45359237;
const MM_PER_INCH = 25.4;

export const inchesToCm = (inches: number) => positive(inches, "Inches") * CM_PER_INCH;
export const cmToInches = (cm: number) => positive(cm, "Centimeters") / CM_PER_INCH;
export const poundsToKg = (lb: number) => positive(lb, "Pounds") * KG_PER_POUND;
export const kgToPounds = (kg: number) => positive(kg, "Kilograms") / KG_PER_POUND;
export const inchesToMm = (inches: number) => positive(inches, "Inches") * MM_PER_INCH;
export const mmToInches = (mm: number) => positive(mm, "Millimeters") / MM_PER_INCH;

export function feetInchesToCm(feet: number, inches: number): number {
  if (!Number.isInteger(feet) || feet < 2 || feet > 8) {
    throw new ValidationError("Enter whole feet from 2 to 8.", "feet");
  }
  if (!Number.isFinite(inches) || inches < 0 || inches > 11.9) {
    throw new ValidationError("Enter inches from 0 to 11.9.", "inches");
  }
  return inchesToCm(feet * 12 + inches);
}

export function cmToFeetInches(cm: number) {
  // Round total tenths first so 12.0 inches automatically becomes a foot.
  const tenths = Math.round(cmToInches(cm) * 10);
  return { feet: Math.floor(tenths / 120), inches: (tenths % 120) / 10 };
}
