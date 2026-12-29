import type { Method } from "../src/index.ts";
import { resolveMethod } from "../src/methods/registry.ts";
import { percentage, positive, record, ValidationError } from "../src/validation.ts";
import type { Units } from "./measurements.ts";
export type AppearancePreference = "system" | "light" | "dark";
export type Preferences = {
  appearance?: AppearancePreference;
  goals?: { bodyFat?: number; waistCm?: number };
  units: Units;
  primaryMethod: Method;
};

export function parsePreferences(value: unknown): Preferences {
  const { units, primaryMethod, goals, appearance } = record(value, "Preferences");
  if (units !== "metric" && units !== "imperial") {
    throw new ValidationError("Units must be metric or imperial.");
  }
  const prefs: Preferences = { units, primaryMethod: resolveMethod(primaryMethod).id };
  if (appearance !== undefined) {
    if (appearance !== "system" && appearance !== "light" && appearance !== "dark") {
      throw new ValidationError("Invalid appearance preference.");
    }
    prefs.appearance = appearance;
  }
  if (goals !== undefined) {
    const { bodyFat, waistCm } = record(goals, "Goals");
    prefs.goals = {};
    if (bodyFat !== undefined) prefs.goals.bodyFat = percentage(bodyFat);
    if (waistCm !== undefined) prefs.goals.waistCm = positive(waistCm, "Waist target");
  }
  return prefs;
}

