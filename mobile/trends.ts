import { getDailyRanges, groupByMethod, type MeasurementEntry, type Method } from "../src/index.ts";

export type ChartRow = { time: Date } & Record<Method, number | null>;

/** Chart Kit uses one yKey per method. Null cells are gaps in that series. */
export function trendRows(
  entries: readonly MeasurementEntry[], selected: readonly Method[], since = -Infinity,
): ChartRow[] {
  const byMethod = groupByMethod(entries);
  const rows: ChartRow[] = [];
  for (const method of selected) {
    for (const entry of byMethod[method]) {
      const time = new Date(entry.timestamp);
      if (time.getTime() < since) continue;
      rows.push({
        time, navy: null, deurenberg: null, jacksonPollock3: null,
        [method]: entry.bodyFatPercentage,
      });
    }
  }
  return rows.sort((a, b) => a.time.getTime() - b.time.getTime());
}

export function localDay(date: Date) {
  const padded = (n: number) => String(n).padStart(2, "0");
  return [date.getFullYear(), padded(date.getMonth() + 1), padded(date.getDate())].join("-");
}

export function latestRange(entries: readonly MeasurementEntry[]) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return getDailyRanges(entries, zone).at(-1);
}
