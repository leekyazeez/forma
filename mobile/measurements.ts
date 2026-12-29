import {
  cmToInches, inchesToCm, kgToPounds, methodRegistry, poundsToKg, ValidationError,
  type MeasurementInput, type Method, type Sex,
} from "../src/index.ts";
import { positive } from "../src/validation.ts";

export type Units = "metric" | "imperial";
export type FieldKey = "height" | "weight" | "waist" | "neck" | "hips" | "age" | "skinfoldSum";
export type FormValues = Partial<Record<FieldKey, string>>;
type Field = { key: FieldKey; label: string; unit: string };
type FieldSpec = { label: string } & Record<Units, [rawKey: string, unit: string]>;

const specs: Record<FieldKey, FieldSpec> = {
  height: { label: "Height", metric: ["heightCm", "cm"], imperial: ["heightIn", "in"] },
  waist: { label: "Waist", metric: ["waistCm", "cm"], imperial: ["waistIn", "in"] },
  neck: { label: "Neck", metric: ["neckCm", "cm"], imperial: ["neckIn", "in"] },
  hips: { label: "Hips", metric: ["hipsCm", "cm"], imperial: ["hipsIn", "in"] },
  weight: { label: "Weight", metric: ["weightKg", "kg"], imperial: ["weightLb", "lb"] },
  age: { label: "Age", metric: ["age", "yr"], imperial: ["age", "yr"] },
  skinfoldSum: { label: "Skinfold sum", metric: ["skinfoldSumMm", "mm"], imperial: ["skinfoldSumMm", "mm"] },
};

export function fieldsFor(method: Method, sex: Sex, units: Units): Field[] {
  const byMethod: Record<Method, FieldKey[]> = {
    navy: sex === "female" ? ["height", "waist", "neck", "hips"] : ["height", "waist", "neck"],
    deurenberg: ["height", "weight", "age"],
    jacksonPollock3: ["skinfoldSum", "age"],
  };
  const keys = byMethod[method];
  if (method !== "deurenberg") keys.push("weight");
  return keys.map(key => ({ key, label: specs[key].label, unit: specs[key][units][1] }));
}

// Mobile numeric keyboards can emit either decimal separator. Reject partial parses.
export function decimal(text: string): number {
  const value = text.trim().replace(",", ".");
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN;
}

type FormResult = {
  errors: FormValues;
  input?: MeasurementInput;
  estimate?: number;
  error?: string;
};

export function evaluateForm(method: Method, sex: Sex, units: Units, values: FormValues): FormResult {
  const fields = fieldsFor(method, sex, units);
  const errors: FormValues = {};
  const raw: Record<string, number | Sex> = { sex };
  for (const { key, label } of fields) {
    const text = values[key]?.trim();
    if (!text && key === "weight" && method !== "deurenberg") continue;
    if (!text) {
      errors[key] = `Enter ${label.toLowerCase()}.`;
      continue;
    }
    try {
      raw[specs[key][units][0]] = positive(decimal(text), label);
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      errors[key] = "Enter a number greater than zero.";
    }
  }
  if (Object.keys(errors).length) return { errors };

  try {
    const { bodyFatPercentage, ...input } = methodRegistry[method].evaluate(raw);
    return { errors, input, estimate: bodyFatPercentage };
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    const field = fields.find(({ key }) => specs[key][units][0] === error.field);
    if (!field) return { errors, error: error.message };
    errors[field.key] = error.message;
    return { errors };
  }
}

function convert(key: FieldKey, value: number, to: Units): number {
  if (key === "age" || key === "skinfoldSum") return value;
  if (key === "weight") return to === "metric" ? poundsToKg(value) : kgToPounds(value);
  return to === "metric" ? inchesToCm(value) : cmToInches(value);
}

export function convertFormValues(values: FormValues, from: Units, to: Units): FormValues {
  const result = { ...values };
  if (from === to) return result;
  for (const key of ["height", "weight", "waist", "neck", "hips"] as const) {
    const value = decimal(values[key] ?? "");
    if (!Number.isFinite(value) || value <= 0) continue;
    // Prefer a short decimal when it round-trips, e.g. 135 lb → 61.235 kg → 135 lb.
    const converted = convert(key, value, to);
    const short = Number(converted.toFixed(2));
    result[key] = String(short > 0 && Number(convert(key, short, from).toFixed(4)) === value
      ? short : Number(converted.toFixed(4)));
  }
  return result;
}

function readings(input: MeasurementInput, units: Units) {
  const { method, rawInputs } = input;
  const lengths = "heightIn" in rawInputs ? "imperial" : "metric";
  const source: Record<string, unknown> = rawInputs;
  return fieldsFor(method, rawInputs.sex, units).filter(field =>
    field.key !== "weight" || rawInputs.weightKg !== undefined || rawInputs.weightLb !== undefined
  ).map(field => {
    const from = field.key === "weight" ? (rawInputs.weightLb !== undefined ? "imperial" : "metric") : lengths;
    const name = specs[field.key][from][0];
    const value = positive(source[name], name);
    return { ...field, value: from === units ? value : convert(field.key, value, units) };
  });
}

export function normalizeInputs(input: MeasurementInput): MeasurementInput {
  const raw: Record<string, number | Sex> = { sex: input.rawInputs.sex };
  for (const { key, value } of readings(input, "metric")) raw[specs[key].metric[0]] = value;
  return methodRegistry[input.method].parse(raw);
}

export function summarizeInputs(input: MeasurementInput, units: Units): string {
  return readings(input, units).map(({ label, unit, value }) => {
    const prefix = input.method === "navy" ? `${label} ` : "";
    return `${prefix}${Number(value.toFixed(2))} ${unit}`;
  }).join(" · ");
}
