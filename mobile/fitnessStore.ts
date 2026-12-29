import { changeFitness, initialFitness, type Fitness, type CheckIn, type Change } from "./streaks.ts";

// Keep the adapter usable with both Expo SQLite and the offline Node test database.
interface SQLiteDatabase {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
  getAllAsync<T>(sql: string): Promise<T[]>;
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export async function openFitness(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS check_ins (
      id TEXT PRIMARY KEY NOT NULL, dateKey TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('workout','rest')),
      tag TEXT, note TEXT, createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS fitness_settings (
      id INTEGER PRIMARY KEY CHECK(id=1),
      weeklyWorkoutGoal INTEGER NOT NULL DEFAULT 3 CHECK(weeklyWorkoutGoal BETWEEN 1 AND 7),
      streakFreezesRemaining INTEGER NOT NULL DEFAULT 1 CHECK(streakFreezesRemaining BETWEEN 0 AND 3),
      frozen TEXT NOT NULL DEFAULT '[]', creditedWeeks TEXT NOT NULL DEFAULT '[]'
    );
    INSERT OR IGNORE INTO fitness_settings(id) VALUES(1);
  `);
  const prefs = await db.getFirstAsync<{ weeklyWorkoutGoal: number; streakFreezesRemaining: number; frozen: string; creditedWeeks: string }>(
    "SELECT * FROM fitness_settings WHERE id=1");
  if (!prefs) throw new Error("Missing workout settings");
  let current: Fitness = { ...initialFitness, weeklyWorkoutGoal: prefs.weeklyWorkoutGoal,
    streakFreezesRemaining: prefs.streakFreezesRemaining, frozen: JSON.parse(prefs.frozen),
    creditedWeeks: JSON.parse(prefs.creditedWeeks), rows: await db.getAllAsync<CheckIn>("SELECT * FROM check_ins") };
  let queue = Promise.resolve();
  return {
    initial: current,
    update(change: Change, today: string) {
      const task = queue.then(async () => {
        const next = changeFitness(current, change, today);
        await db.withTransactionAsync(async () => {
          if ("entry" in change) {
            const row = next.rows[0]!;
            await db.runAsync(`INSERT INTO check_ins(id,dateKey,status,tag,note,createdAt) VALUES(?,?,?,?,?,?)
              ON CONFLICT(dateKey) DO UPDATE SET status=excluded.status,tag=excluded.tag,note=excluded.note`,
              row.id, row.dateKey, row.status, row.tag, row.note, row.createdAt);
          }
          await db.runAsync(`UPDATE fitness_settings SET weeklyWorkoutGoal=?, streakFreezesRemaining=?,
            frozen=?, creditedWeeks=? WHERE id=1`, next.weeklyWorkoutGoal, next.streakFreezesRemaining,
            JSON.stringify(next.frozen), JSON.stringify(next.creditedWeeks));
        });
        current = next;
        return next;
      });
      queue = task.then(() => {}, () => {});
      return task;
    },
  };
}
