import { exportBackup } from "../mobile/backup.ts";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test, { type TestContext } from "node:test";
import { createTracker } from "../mobile/storage.ts";

const imperial = {
  id: "bmi",
  timestamp: "2026-02-01T22:30:00-04:00",
  method: "deurenberg",
  rawInputs: { sex: "male", heightIn: 70, weightLb: 150, age: 32 },
} as const;
const metric = {
  id: "tape",
  timestamp: "2026-02-02T01:00:00Z",
  method: "navy",
  rawInputs: { sex: "female", heightCm: 165, neckCm: 33, waistCm: 75, hipsCm: 98 },
} as const;

// Exercise the actual SQLite statements behind the two asynchronous Expo methods.
function database(t: TestContext) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  return {
    async runAsync(sql: string, ...params: (string | null)[]) {
      return sqlite.prepare(sql).run(...params);
    },
    async getFirstAsync<T>(sql: string, ...params: string[]) {
      return (sqlite.prepare(sql).get(...params) as T | undefined) ?? null;
    },
  };
}

test("SQLite preserves raw entries and maintains a metric copy through deletion", async (t) => {
  const db = database(t);
  const tracker = await createTracker(db);
  const readMetrics = async () => {
    const row = await db.getFirstAsync<{ metric_inputs: string }>(
      "SELECT metric_inputs FROM tracker_state WHERE key = ?", "body-fat:measurements:v1",
    );
    assert.ok(row);
    return JSON.parse(row.metric_inputs);
  };
  const first = await tracker.save(metric);
  const second = await tracker.save(imperial);
  assert.deepEqual(second.rawInputs, imperial.rawInputs);
  assert.deepEqual(await readMetrics(), {
    tape: metric.rawInputs,
    bmi: { sex: "male", heightCm: 177.8, weightKg: 68.0388555, age: 32 },
  });
  const reopened = await createTracker(db);
  assert.deepEqual(await reopened.list(), [second, first]);
  assert.equal(await reopened.remove("bmi"), true);
  assert.equal(await reopened.remove("bmi"), false);
  assert.deepEqual(await readMetrics(), { tape: metric.rawInputs });
  assert.deepEqual(await tracker.list(), [first]);
});

test("historical estimates survive new writes and simultaneous saves on one connection", async (t) => {
  const db = database(t);
  const tracker = await createTracker(db);
  const other = await createTracker(db);
  const previous = { ...await tracker.save(metric), bodyFatPercentage: 27.5 };
  await db.runAsync(
    "UPDATE tracker_state SET value = ? WHERE key = ?",
    JSON.stringify([previous]), "body-fat:measurements:v1",
  );
  const [middle, latest] = await Promise.all([
    tracker.save(imperial),
    other.save({ ...imperial, id: "latest", timestamp: "2026-02-05T10:00:00Z" }),
  ]);
  assert.deepEqual(await tracker.list(), [latest, middle, previous]);
});

test("preferences persist independently of readings and reject invalid settings", async (t) => {
  const db = database(t);
  const tracker = await createTracker(db);
  assert.deepEqual(await tracker.getPreferences(), { units: "metric", primaryMethod: "navy" });
  const preferences = { units: "imperial", primaryMethod: "jacksonPollock3" } as const;
  await tracker.setPreferences(preferences);
  const saved = await tracker.save(imperial);
  // @ts-expect-error Exercise runtime validation of an untyped caller's units.
  await assert.rejects(tracker.setPreferences({ ...preferences, units: "unknown" }), /Units/);
  // @ts-expect-error Exercise runtime validation of an unknown method ID.
  await assert.rejects(tracker.setPreferences({ ...preferences, primaryMethod: "unknown" }), /method/);
  const reopened = await createTracker(db);
  assert.deepEqual(await reopened.getPreferences(), preferences);
  assert.deepEqual(await reopened.list(), [saved]);
});

test("v1 records coexist with optional weight, checklist and goals after reopening", async t => {
  const db = database(t);
  const tracker = await createTracker(db);
  const old = await tracker.save(metric);
  const prefs = await tracker.getPreferences();
  const goals = { bodyFat: 21, waistCm: 74 };
  await tracker.setPreferences({ ...prefs, goals });
  const checklist = { morning: true, fasting: false, relaxed: true };
  const added = await tracker.save({ ...imperial, method: "jacksonPollock3", id: "new",
    rawInputs: { sex: "female", skinfoldSumMm: 55, age: 35, weightLb: 150, checklist } });
  const reopened = await createTracker(db);
  assert.deepEqual(await reopened.getPreferences(), { ...prefs, goals });
  assert.deepEqual(await reopened.list(), [added, old]);
  assert.deepEqual(added.rawInputs.checklist, checklist);
  const row = await db.getFirstAsync<{ metric_inputs: string }>("SELECT metric_inputs FROM tracker_state WHERE key = ?", "body-fat:measurements:v1");
  assert.equal(JSON.parse(row!.metric_inputs).new.weightKg, 68.0388555);
  await assert.rejects(reopened.setPreferences({ ...prefs, goals: { waistCm: -5 } }));
  await reopened.setPreferences({ ...prefs, goals: {} });
  assert.deepEqual((await tracker.getPreferences()).goals, {});
});

test("restore skips existing and repeated IDs, keeps local photos and restores preferences atomically", async t => {
  const db = database(t);
  const tracker = await createTracker(db);
  const photos = { front: "00000000-1111-2222-3333-444444444444.jpg", side: "00000000-1111-2222-3333-444444444445.png" };
  const local = await tracker.save({ ...metric, rawInputs: { ...metric.rawInputs, photos } });
  const incoming = { ...imperial, bodyFatPercentage: 19.3 };
  const prefs = { primaryMethod: "deurenberg", units: "imperial", goals: { bodyFat: 19 } } as const;
  const text = exportBackup([{ ...local, bodyFatPercentage: 10 }, incoming, incoming], prefs);
  await assert.rejects(tracker.restore(text.replace("19.3", "-1")));
  await db.runAsync("CREATE TRIGGER reject_settings BEFORE INSERT ON tracker_state WHEN NEW.key = 'body-fat:preferences:v1' BEGIN SELECT RAISE(ABORT, 'full'); END");
  await assert.rejects(tracker.restore(text), /full/);
  assert.deepEqual(await tracker.list(), [local]);
  assert.equal((await tracker.getPreferences()).units, "metric");
  await db.runAsync("DROP TRIGGER reject_settings");
  assert.deepEqual(await tracker.restore(text), { added: 1, skipped: 2 });
  assert.deepEqual(await tracker.restore(text), { added: 0, skipped: 3 });
  const reopened = await createTracker(db);
  assert.deepEqual(await reopened.list(), [incoming, local]);
  assert.deepEqual(await reopened.getPreferences(), prefs);
  const changed = await reopened.removePhoto(local.id, "front");
  assert.deepEqual(changed.rawInputs.photos, { side: photos.side });
  await reopened.removePhoto(local.id, "side");
  assert.equal((await tracker.list())[1]?.rawInputs.photos, undefined);
});

test("device privacy and schedule survive reopening and stay separate from backups", async t => {
  const db = database(t);
  const tracker = await createTracker(db);
  const local = JSON.stringify({ privacyLockEnabled: true, reminderEnabled: true, reminderWeekday: 3,
    reminderHour: 7, reminderMinute: 5, reminderNotificationId: "local-only" });
  await tracker.device.write(local);
  const reopened = await createTracker(db);
  assert.equal(await reopened.device.read(), local);
  const backup = exportBackup([], await reopened.getPreferences());
  assert.doesNotMatch(backup, /privacyLockEnabled|local-only/);
  await reopened.restore(backup);
  assert.equal(await reopened.device.read(), local);
});
