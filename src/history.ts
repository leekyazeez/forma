import type { MeasurementEntry } from "./entry.ts";
import { methodRegistry, type Method } from "./methods/registry.ts";

export type MethodGroups = {
  readonly [M in Method]: readonly Extract<MeasurementEntry, { method: M }>[];
};

/** Keep readings in their original order within each method's own series. */
export function groupByMethod(entries: readonly MeasurementEntry[]): MethodGroups {
  const groups = Object.fromEntries(
    Object.keys(methodRegistry).map((method) => [method, [] as MeasurementEntry[]]),
  ) as Record<Method, MeasurementEntry[]>;

  for (const entry of entries) {
    groups[entry.method].push(entry);
  }
  return groups as MethodGroups;
}

export interface DailyRange {
  readonly day: string;
  readonly min: number;
  readonly max: number;
}

function calendarDay(formatter: Intl.DateTimeFormat, timestamp: string): string {
  // Locale-specific separators and field ordering can vary across runtimes.
  const parts = formatter.formatToParts(new Date(timestamp));
  const get = (field: "year" | "month" | "day") =>
    parts.find(({ type }) => type === field)!.value;
  return `${get("year").padStart(4, "0")}-${get("month")}-${get("day")}`;
}

/** Include every reading in the bounds, but require two distinct methods per day. */
export function getDailyRanges(
  entries: readonly MeasurementEntry[],
  timeZone = "UTC",
): DailyRange[] {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const days = new Map<string, { methods: Set<Method>; min: number; max: number }>();

  for (const { timestamp, method, bodyFatPercentage } of entries) {
    const day = calendarDay(formatter, timestamp);
    const range = days.get(day) ?? {
      methods: new Set<Method>(),
      min: bodyFatPercentage,
      max: bodyFatPercentage,
    };
    range.methods.add(method);
    range.min = Math.min(range.min, bodyFatPercentage);
    range.max = Math.max(range.max, bodyFatPercentage);
    days.set(day, range);
  }

  const result: DailyRange[] = [];
  for (const [day, { methods, min, max }] of days) {
    if (methods.size > 1) result.push({ day, min, max });
  }
  return result.sort((a, b) => a.day.localeCompare(b.day));
}
