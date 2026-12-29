import { entryMetrics, groupByMethod, kgToPounds, type MeasurementEntry, type Method } from "../src/index.ts";
import type { FoodLog } from "./nutrition.ts";
import { mondayIndex, shift, type Fitness } from "./streaks.ts";
import { localDay } from "./trends.ts";

export type Metric = Method | "weight" | "calories";
export type Point = { day: string; value: number };
export type Period = "seven" | "week" | "month" | "year";

export function series(metric: Metric, entries: MeasurementEntry[], logs: FoodLog[], imperial: boolean) {
  if (metric === "calories") {
    const totals = new Map<string, number>();
    for (const log of logs) totals.set(log.dateKey, (totals.get(log.dateKey) ?? 0) + log.calories);
    return Array.from(totals, ([day, value]) => ({ day, value })).sort((a,b) => a.day.localeCompare(b.day));
  }
  const rows = metric === "weight" ? entries : groupByMethod(entries)[metric];
  return [...rows].sort((a,b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)).flatMap(e => {
    const day = localDay(new Date(e.timestamp));
    if (metric !== "weight") return [{ day, value: e.bodyFatPercentage }];
    const weight = entryMetrics(e).weightKg;
    return weight === undefined ? [] : [{ day, value: imperial ? kgToPounds(weight) : weight }];
  });
}

export function periodStats(points: Point[], today: string, period: Period) {
  const start = period === "seven" ? shift(today, -6) : period === "week" ? shift(today, -mondayIndex(today)) :
    period === "month" ? today.slice(0, 7) + "-01" : today.slice(0, 4) + "-01-01";
  const before = shift(start, -1);
  const previousStart = period === "year" ? before.slice(0, 4) + "-01-01" :
    period === "month" ? before.slice(0, 7) + "-01" : shift(start, -7);
  const average = (a: string, b: string) => {
    const selected = points.filter(p => p.day >= a && p.day <= b);
    return selected.length ? selected.reduce((sum,p) => sum + p.value, 0) / selected.length : undefined;
  };
  const value = average(start, today), previous = average(previousStart, before);
  return { value, delta: value === undefined || previous === undefined ? undefined : value - previous };
}

export function longestSeries(data: Fitness, today: string) {
  const days = new Set([...data.frozen, ...data.rows.map(r => r.dateKey)]);
  let longest = 0, current = 0;
  for (const day of [...days].sort()) {
    if (day > today) break;
    current = days.has(shift(day, -1)) ? current + 1 : 1;
    longest = Math.max(longest, current);
  }
  return longest;
}
