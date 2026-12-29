import {
  createMeasurementStore, type KeyValueStorage, type MeasurementEntry,
} from "../src/index.ts";
import { normalizeInputs } from "./measurements.ts";
import { parsePreferences, type Preferences } from "./preferences.ts";
import { parseBackup } from "./backup.ts";
export type { Preferences } from "./preferences.ts";

function metrics(entries: MeasurementEntry[]) {
  return JSON.stringify(Object.fromEntries(entries.map(entry => [entry.id, normalizeInputs(entry).rawInputs])));
}

// The subset of Expo's SQLiteDatabase used by the tracker.
interface Database {
  runAsync(sql: string, ...params: (string | null)[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, ...params: string[]): Promise<T | null>;
}

const deviceKey = "body-fat:device:v1";
const preferencesKey = "body-fat:preferences:v1";
const adapters = new WeakMap<Database, KeyValueStorage>();

function sqliteStorage(db: Database): KeyValueStorage {
  return {
    async getItem(key) {
      const row = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM tracker_state WHERE key = ?", key,
      );
      return row?.value ?? null;
    },
    async setItem(key, value) {
      // The core supplies validated entries. Write their metric copies atomically
      // alongside the original five-field records, without replacing rawInputs.
      let metricInputs = null;
      if (key !== preferencesKey && key !== deviceKey) {
        const entries: MeasurementEntry[] = JSON.parse(value);
        metricInputs = metrics(entries);
      }
      await db.runAsync(
        `INSERT INTO tracker_state (key, value, metric_inputs) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value, metric_inputs = excluded.metric_inputs`,
        key, value, metricInputs,
      );
    },
  };
}

export async function createTracker(db: Database) {
  await db.runAsync(`CREATE TABLE IF NOT EXISTS tracker_state (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    metric_inputs TEXT
  )`);
  // Share the core store's write queue when the same connection is reused.
  const storage = adapters.get(db) ?? sqliteStorage(db);
  adapters.set(db, storage);
  const entries = createMeasurementStore(storage);
  return {
    device: { read: () => storage.getItem(deviceKey), write: (value: string) => storage.setItem(deviceKey, value) },
    save: entries.save,
    remove: entries.remove,
    removePhoto: entries.removePhoto,
    async restore(text: string) {
      const { entries: incoming, preferences } = parseBackup(text);
      return entries.merge(incoming, async (key, rows) => {
        // One SQLite statement commits both records or neither.
        await db.runAsync(
          `INSERT INTO tracker_state (key, value, metric_inputs) VALUES (?, ?, ?), (?, ?, NULL)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, metric_inputs = excluded.metric_inputs`,
          key, JSON.stringify(rows), metrics(rows), preferencesKey, JSON.stringify(preferences),
        );
      });
    },
    async list(): Promise<MeasurementEntry[]> {
      const readings = await entries.list();
      return readings.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    },
    async getPreferences(): Promise<Preferences> {
      const value = await storage.getItem(preferencesKey);
      return value === null
        ? { units: "metric", primaryMethod: "navy" }
        : parsePreferences(JSON.parse(value));
    },
    async setPreferences(preferences: Preferences): Promise<void> {
      await storage.setItem(preferencesKey, JSON.stringify(parsePreferences(preferences)));
    },
  };
}

export type Tracker = Awaited<ReturnType<typeof createTracker>>;
