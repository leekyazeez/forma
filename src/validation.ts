export class ValidationError extends Error {
  override name = "ValidationError";
  /** Raw input key for errors associated with a specific measurement. */
  readonly field: string | undefined;

  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

export function record(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ValidationError(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

export type Sex = "male" | "female";

export function readSex(value: unknown): Sex {
  if (value !== "male" && value !== "female") {
    throw new ValidationError('Sex must be "male" or "female".');
  }
  return value;
}

export function positive(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new ValidationError(`${name} must be a finite number greater than zero.`);
  }
  return value;
}

/** Copy only validated numeric fields. Reject mixed units and unrecognized inputs. */
export function measurements<Key extends string>(
  inputs: Record<string, unknown>,
  ...keys: Key[]
): Record<Key, number> {
  const result = {} as Record<Key, number>;
  for (const key of keys) result[key] = positive(inputs[key], key);
  const allowed = new Set<string>(["sex", ...keys]);
  for (const key of Object.keys(inputs)) {
    if (!allowed.has(key)) throw new ValidationError(`Unexpected measurement field "${key}".`);
  }
  return result;
}

export function checkAge(age: number, minimum: number): void {
  if (!Number.isSafeInteger(age) || age < minimum) {
    throw new ValidationError(`Age must be at least ${minimum} for this formula, in whole years.`, "age");
  }
}

export function percentage(value: unknown): number {
  const result = positive(value, "Body fat percentage");
  if (result >= 100) {
    throw new ValidationError("Body fat percentage must be below 100. Check your measurements and units.");
  }
  return result;
}
