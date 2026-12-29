import { entryMetrics, parseEntry, type MeasurementEntry } from "../src/index.ts";
import { record, ValidationError } from "../src/validation.ts";
import { parsePreferences, type Preferences } from "./preferences.ts";

export function csvCell(value: unknown) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

const rawKeys = ["sex", "age", "heightCm", "heightIn", "weightKg", "weightLb", "waistCm", "waistIn",
  "neckCm", "neckIn", "hipsCm", "hipsIn", "skinfoldSumMm"];
const checks = ["morning", "fasting", "relaxed"] as const;

export function exportCSV(entries: MeasurementEntry[]) {
  const rows: unknown[][] = [["date", "method", "bodyFatPercentage", "weightKg", "fatMassKg", "leanMassKg",
    "consistencyScore", ...rawKeys.map(k => "rawInputs." + k), ...checks.map(k => "rawInputs.checklist." + k)]];
  for (const entry of entries) {
    const { weightKg, fatMassKg, leanMassKg } = entryMetrics(entry);
    const raw: Record<string, unknown> = entry.rawInputs;
    const answers = entry.rawInputs.checklist;
    rows.push([entry.timestamp, entry.method, entry.bodyFatPercentage, weightKg, fatMassKg, leanMassKg,
      answers && checks.filter(k => answers[k]).length, ...rawKeys.map(k => raw[k]), ...checks.map(k => answers?.[k])]);
  }
  return rows.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function exportBackup(entries: MeasurementEntry[], preferences: Preferences) {
  const { goals = {}, ...settings } = parsePreferences(preferences);
  return JSON.stringify({ version: 1, settings, goals, entries: entries.map(entry => {
    const parsed = parseEntry(entry);
    const { photos: _private, ...rawInputs } = parsed.rawInputs;
    return { ...parsed, rawInputs };
  }) }, null, 2);
}

function strict(value: unknown, keys: string[]) {
  const obj = record(value, "Backup section");
  if (Object.keys(obj).some(k => !keys.includes(k))) throw new ValidationError("Unexpected backup field.");
  return obj;
}

export function parseBackup(text: string) {
  const data = strict(JSON.parse(text), ["version", "settings", "goals", "entries"]);
  if (data.version !== 1 || !Array.isArray(data.entries)) throw new ValidationError("Invalid Forma backup.");
  const settings = strict(data.settings, ["units", "primaryMethod", "appearance"]);
  const goals = strict(data.goals, ["waistCm", "bodyFat"]);
  const preferences = parsePreferences({ ...settings, goals });
  const entries = data.entries.map(item => {
    const raw = record(record(item, "Entry").rawInputs, "Inputs");
    if ("photos" in raw) throw new ValidationError("Backups cannot link private photos.");
    if ("checklist" in raw) strict(raw.checklist, [...checks]);
    return parseEntry(item);
  });
  return { preferences, entries };
}
