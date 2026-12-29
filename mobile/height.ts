import { cmToFeetInches, cmToInches, feetInchesToCm, ValidationError } from "../src/index.ts";
import { decimal } from "./measurements.ts";

export type HeightDraft = { cm: string; feet: string; inches: string; source: "metric" | "imperial" };
export const emptyHeight: HeightDraft = { cm: "", feet: "", inches: "", source: "metric" };

export function imperialHeight(draft: HeightDraft) {
  try {
    const cm = feetInchesToCm(decimal(draft.feet), decimal(draft.inches));
    return { cm, total: draft.source === "metric" ? cmToInches(decimal(draft.cm))
      : decimal(draft.feet) * 12 + decimal(draft.inches) };
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    return { error: error.message };
  }
}

// Only edits change the source. Switching units never overwrites incomplete text
// or feeds rounded display values back into the calculator.
export function editHeight(draft: HeightDraft, field: "cm" | "feet" | "inches", text: string): HeightDraft {
  if (field === "cm") {
    const cm = decimal(text);
    if (!Number.isFinite(cm) || cm <= 0) return { ...emptyHeight, cm: text };
    const { feet, inches } = cmToFeetInches(cm);
    return { cm: text, feet: String(feet), inches: String(inches), source: "metric" };
  }
  const next: HeightDraft = { ...draft, [field]: text, source: "imperial" };
  const { cm } = imperialHeight(next);
  return { ...next, cm: cm === undefined ? "" : String(Number(cm.toFixed(6))) };
}
