import type { AwardId, Unlocks } from "./awardsConfig.ts";

export async function openAwards(db: {
  execAsync(sql: string): Promise<void>;
  getAllAsync<T>(sql: string): Promise<T[]>;
  runAsync(sql: string, ...args: string[]): Promise<{ changes: number | bigint }>;
}) {
  await db.execAsync("CREATE TABLE IF NOT EXISTS unlocked_awards (id TEXT PRIMARY KEY, unlockedAt TEXT NOT NULL)");
  const rows = await db.getAllAsync<{ id: AwardId; unlockedAt: string }>("SELECT id, unlockedAt FROM unlocked_awards");
  const dates: Unlocks = Object.fromEntries(rows.map(r => [r.id,r.unlockedAt]));
  async function unlock(ids: AwardId[]) {
    const fresh: AwardId[] = [];
    const now = new Date().toISOString();
    for (const id of ids) {
      if (dates[id]) continue;
      const result = await db.runAsync("INSERT OR IGNORE INTO unlocked_awards (id, unlockedAt) VALUES (?, ?)",id,now);
      if (result.changes) fresh.push(id);
      dates[id] ??= now;
    }
    return { dates: {...dates}, fresh };
  }
  return { unlock };
}
