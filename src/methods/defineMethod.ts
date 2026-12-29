import { parsePhotos, type Photos } from "../photos.ts";
import { percentage, positive, record, ValidationError } from "../validation.ts";

export type Checklist = Readonly<{ morning: boolean; fasting: boolean; relaxed: boolean }>;

function parseChecklist(input: unknown): Checklist {
  const { morning, fasting, relaxed } = record(input, "Checklist");
  if (typeof morning !== "boolean" || typeof fasting !== "boolean" || typeof relaxed !== "boolean") {
    throw new ValidationError("Expected three checklist answers.");
  }
  return Object.freeze({ morning, fasting, relaxed });
}

/** Parsing also works on historical entries, without applying today's formula. */
export function defineMethod<Id extends string, Inputs>(
  id: Id,
  name: string,
  parseInputs: (value: unknown) => Inputs,
  estimate: (inputs: Inputs) => number,
) {
  function parse(value: unknown) {
    const { photos, checklist, ...fields } = record(value, "Method inputs");
    const extras: { photos?: Photos; checklist?: Checklist; weightKg?: number; weightLb?: number } = {};
    if (photos !== undefined) extras.photos = parsePhotos(photos);
    if (checklist !== undefined) extras.checklist = parseChecklist(checklist);
    // BMI validates its required weight together with height. Other methods
    // accept a supplemental weight without including it in the formula.
    if (id !== "deurenberg") {
      const key = "weightLb" in fields ? "weightLb" : "weightKg";
      if (key in fields) {
        extras[key] = positive(fields[key], key);
        delete fields[key];
      }
    }
    const rawInputs = Object.freeze({ ...parseInputs(fields), ...extras });
    return { method: id, rawInputs } as const;
  }

  function evaluate(value: unknown) {
    const reading = parse(value);
    return { ...reading, bodyFatPercentage: percentage(estimate(reading.rawInputs)) };
  }

  return {
    id,
    name,
    parse,
    evaluate,
    calculate: (inputs: Inputs) => evaluate(inputs).bodyFatPercentage,
  } as const;
}
