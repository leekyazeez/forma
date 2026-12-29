import type { MeasurementEntry } from "./entry.ts";
import { inchesToCm, poundsToKg } from "./units.ts";
import { percentage, positive } from "./validation.ts";

export function calculateBodyComposition(weightKg: number, bodyFatPercentage: number) {
  const fatMassKg = positive(weightKg, "Weight") * (percentage(bodyFatPercentage) / 100);
  return { fatMassKg, leanMassKg: weightKg - fatMassKg };
}

export function entryMetrics({ rawInputs: raw, bodyFatPercentage }: MeasurementEntry) {
  const weightKg = raw.weightKg ?? (raw.weightLb === undefined ? undefined : poundsToKg(raw.weightLb));
  const waistCm = "waistCm" in raw ? raw.waistCm : "waistIn" in raw ? inchesToCm(raw.waistIn) : undefined;
  const composition = weightKg === undefined ? undefined : calculateBodyComposition(weightKg, bodyFatPercentage);
  return { bodyFatPercentage, waistCm, weightKg, fatMassKg: composition?.fatMassKg, leanMassKg: composition?.leanMassKg };
}

// Compare local calendar days even across daylight-saving transitions.
function day(timestamp: string) {
  const d = new Date(timestamp);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}

export function compareEntries(a: MeasurementEntry, b: MeasurementEntry) {
  const [earlier, later] = Date.parse(a.timestamp) <= Date.parse(b.timestamp) ? [a, b] : [b, a];
  const start = entryMetrics(earlier);
  const end = entryMetrics(later);
  function delta(key: keyof typeof start) {
    const x = start[key], y = end[key];
    return x === undefined || y === undefined ? undefined : y - x;
  }
  return { earlier, later, start, end, delta, days: day(later.timestamp) - day(earlier.timestamp),
    differentMethods: earlier.method !== later.method };
}

export function goalProgress(baseline: number, current: number, target: number) {
  if (baseline === target) return current === target ? 1 : 0;
  return Math.max(0, Math.min(1, (current - baseline) / (target - baseline)));
}
