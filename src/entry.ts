import { resolveMethod, type MeasurementInput } from "./methods/registry.ts";
import { percentage, record, ValidationError } from "./validation.ts";

export type EntryDraft = MeasurementInput & {
  readonly id: string;
  readonly timestamp: string;
};

export type MeasurementEntry = EntryDraft & {
  readonly bodyFatPercentage: number;
};

// Require a specific instant. A date without an offset depends on the device's time zone.
const fullTimestamp = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
const entryFields = new Set(["id", "timestamp", "method", "bodyFatPercentage", "rawInputs"]);

function metadata({ id, timestamp }: Record<string, unknown>) {
  if (typeof id !== "string" || !id.trim()) throw new ValidationError("Entry ID is required.");
  if (typeof timestamp !== "string" || !fullTimestamp.test(timestamp) || !Number.isFinite(Date.parse(timestamp))) {
    throw new ValidationError("Timestamp must be an ISO date and time with seconds and Z or a UTC offset.");
  }
  // Some Date implementations silently roll impossible dates into the following month.
  const date = timestamp.slice(0, 10);
  if (new Date(date).toISOString().slice(0, 10) !== date) {
    throw new ValidationError("Timestamp must contain a valid calendar date.");
  }
  return { id, timestamp };
}

/** Compute a fresh result from a validated snapshot of the original inputs. */
export function createEntry(draft: EntryDraft): MeasurementEntry {
  const fields = record(draft, "Entry draft");
  return {
    ...metadata(fields),
    ...resolveMethod(fields.method).evaluate(fields.rawInputs),
  };
}

/** Validate stored data while retaining the percentage that was originally recorded. */
export function parseEntry(value: unknown): MeasurementEntry {
  const fields = record(value, "Measurement entry");
  for (const key of Object.keys(fields)) {
    if (!entryFields.has(key)) throw new ValidationError(`Unexpected entry field "${key}".`);
  }
  return {
    ...metadata(fields),
    ...resolveMethod(fields.method).parse(fields.rawInputs),
    bodyFatPercentage: percentage(fields.bodyFatPercentage),
  };
}
