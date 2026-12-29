import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { openFitness } from "../mobile/fitnessStore.ts";
import { changeDaily, defaults, readSettings } from "../mobile/device.ts";
import { localDay } from "../mobile/trends.ts";
import { canFreeze, changeFitness, initialFitness, shift, streaks, type CheckIn } from "../mobile/streaks.ts";

function entry(dateKey: string, status: CheckIn["status"] = "workout"): CheckIn {
  return { dateKey, status, tag: null, note: null, createdAt: dateKey + "T12:00:00Z", id: dateKey };
}

test("local midnight, leap day, year and DST boundaries", () => {
  assert.equal(localDay(new Date(2026, 0, 1, 0, 1)), "2026-01-01");
  assert.equal(shift("2024-03-01", -1), "2024-02-29");
  assert.equal(shift("2026-03-08", 1), "2026-03-09");
  assert.equal(shift("2026-11-01", 1), "2026-11-02");
  assert.equal(shift("2026-01-01", -1), "2025-12-31");
});

test("rest protects a daily streak, Monday resets the count and Sunday closes the week", () => {
  const data = { ...initialFitness, rows: [entry("2025-12-31"), entry("2026-01-01", "rest"),
    entry("2026-01-02"), entry("2026-01-03")] };
  const stats = streaks(data, "2026-01-04");
  assert.equal(stats.currentDailyStreak, 4);
  assert.equal(stats.thisWeekCount, 3);
  assert.equal(stats.currentWeeklyStreak, 1);
  const monday = streaks(data, "2026-01-05");
  assert.equal(monday.thisWeekCount, 0);
  assert.equal(monday.currentDailyStreak, 0);
  assert.equal(monday.currentWeeklyStreak, 1);
  assert.equal(streaks(data, "2026-01-12").currentWeeklyStreak, 0);
  assert.equal(streaks(data, "2026-01-12").bestWeeklyStreak, 1);
});

test("goal changes recalculate all weeks without duplicating four-week awards", () => {
  const today = "2026-01-05";
  const rows = Array.from({ length: 8 }, (_, i) => entry(shift(today, -7 * i)));
  const earned = changeFitness({ ...initialFitness, rows }, { goal: 1 }, today);
  assert.equal(earned.streakFreezesRemaining, 3);
  assert.equal(streaks(earned, today).currentWeeklyStreak, 8);
  const harder = changeFitness({ ...earned, streakFreezesRemaining: 1 }, { goal: 2 }, today);
  assert.equal(streaks(harder, today).currentWeeklyStreak, 0);
  assert.equal(changeFitness(harder, { goal: 1 }, today).streakFreezesRemaining, 1);
  assert.throws(() => changeFitness(earned, { goal: 8 }, today));
  const more = changeFitness({ ...initialFitness, rows: [...rows, ...rows.map(r => entry(shift(r.dateKey, -56)))] }, { goal: 1 }, today);
  assert.equal(more.streakFreezesRemaining, 3);
});

test("freeze bridges a single gap, never counts as a workout and is refunded on correction", () => {
  const today = "2026-02-01", gap = "2026-01-31";
  const data = { ...initialFitness, rows: [entry("2026-01-30"), entry(today)] };
  const frozen = changeFitness(data, { freeze: gap }, today);
  assert.equal(streaks(frozen, today).currentDailyStreak, 3);
  assert.equal(streaks(frozen, today).thisWeekCount, 2);
  assert.equal(frozen.streakFreezesRemaining, 0);
  assert.equal(canFreeze(frozen, gap, today), false);
  assert.equal(canFreeze({ ...data, rows: [entry("2026-01-29")] }, "2026-01-30", today), false);
  const corrected = changeFitness(frozen, { entry: entry(gap, "rest") }, today);
  assert.equal(corrected.streakFreezesRemaining, 1);
  assert.deepEqual(corrected.frozen, []);
  for (const n of [-8, 1]) assert.throws(() => changeFitness(data, { entry: entry(shift(today, n)) }, today));
});

test("SQLite serializes edits, retains the original ID and reopens with the goal and freeze", async t => {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  const db = {
    execAsync: async (sql: string) => sqlite.exec(sql),
    getFirstAsync: async (sql: string) => sqlite.prepare(sql).get(),
    getAllAsync: async (sql: string) => sqlite.prepare(sql).all(),
    runAsync: async (sql: string, ...args: string[]) => sqlite.prepare(sql).run(...args),
    async withTransactionAsync(fn: () => Promise<void>) {
      sqlite.exec("BEGIN");
      try { await fn(); sqlite.exec("COMMIT"); } catch (error) { sqlite.exec("ROLLBACK"); throw error; }
    },
  } as unknown as Parameters<typeof openFitness>[0];
  const store = await openFitness(db);
  const today = "2026-01-02";
  await Promise.all([
    store.update({ entry: entry("2025-12-26") }, today),
    store.update({ entry: { ...entry("2025-12-26", "rest"), id: "other" } }, today),
    store.update({ entry: entry("2025-12-31") }, today),
    store.update({ freeze: "2026-01-01" }, today),
    store.update({ goal: 4 }, today),
  ]);
  const { initial } = await openFitness(db);
  assert.equal(initial.weeklyWorkoutGoal, 4);
  assert.equal(initial.rows.length, 2);
  assert.equal(initial.rows.find(r => r.id === "2025-12-26")?.status, "rest");
  assert.equal(initial.streakFreezesRemaining, 0);
  assert.deepEqual(initial.frozen, ["2026-01-01"]);
});

test("daily scheduling is independent from weekly, including old installations", async () => {
  let state = readSettings(JSON.stringify({ privacyLockEnabled: true, reminderEnabled: true, reminderWeekday: 3,
    reminderHour: 8, reminderMinute: 15, reminderNotificationId: "forma-weekly" }));
  assert.equal(state.dailyHour, defaults.dailyHour);
  const calls: string[] = [];
  const api = {
    permission: async () => { calls.push("permission"); return true; },
    schedule: async ({ hour, minute }: { hour: number; minute: number }) => { calls.push(hour + "/" + minute); return "forma-daily"; },
    cancel: async (id: string) => { calls.push(id); },
  };
  const save = async (value: typeof state) => { state = readSettings(JSON.stringify(value)); };
  await changeDaily(state, { reminderEnabled: true }, api, save);
  await changeDaily(state, { reminderHour: 20, reminderMinute: 5 }, api, save);
  await changeDaily(state, { reminderEnabled: false }, api, save);
  assert.deepEqual(calls, ["permission", "18/0", "forma-daily", "20/5", "forma-daily"]);
  assert.equal(state.dailyCheckInNotificationId, null);
  assert.equal(state.reminderNotificationId, "forma-weekly");
  assert.equal(state.reminderHour, 8);
});
