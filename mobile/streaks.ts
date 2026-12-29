export type CheckIn = {
  id: string; dateKey: string; status: "workout" | "rest";
  tag: string | null; note: string | null; createdAt: string;
};
export type Fitness = {
  weeklyWorkoutGoal: number;
  streakFreezesRemaining: number;
  frozen: string[];
  creditedWeeks: string[];
  rows: CheckIn[];
};
export const initialFitness: Fitness = {
  weeklyWorkoutGoal: 3, streakFreezesRemaining: 1, frozen: [], creditedWeeks: [], rows: [],
};

// Only the local YYYY-MM-DD enters this calculation. UTC is a calendar
// arithmetic workspace, never the source of the user's current date.
export function shift(key: string, days: number) {
  const date = new Date(key + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function mondayIndex(key: string) {
  return (new Date(key + "T00:00:00Z").getUTCDay() + 6) % 7;
}
const week = (day: string) => shift(day, -mondayIndex(day));

export function streaks(data: Fitness, today: string) {
  const days = new Set(data.frozen);
  const counts = new Map<string, number>();
  for (const row of data.rows) {
    if (row.dateKey > today || days.has(row.dateKey)) continue;
    days.add(row.dateKey);
    if (row.status === "workout") {
      const key = week(row.dateKey);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  let currentDailyStreak = 0;
  // Today and the current week are still open until they end.
  for (let d = days.has(today) ? today : shift(today, -1); days.has(d); d = shift(d, -1)) currentDailyStreak++;
  const current = week(today);
  const hits = [...counts.keys()].filter(key => counts.get(key)! >= data.weeklyWorkoutGoal).sort();
  let last = "", run = 0, bestWeeklyStreak = 0;
  const credited = new Set(data.creditedWeeks);
  const newCredits: string[] = [];
  let block: string[] = [];
  for (const key of hits) {
    if (last && shift(last, 7) !== key) { run = 0; block = []; }
    last = key;
    bestWeeklyStreak = Math.max(bestWeeklyStreak, ++run);
    // Count each week once, including when a goal change joins two runs.
    if (credited.has(key)) block = [];
    else block.push(key);
    if (block.length === 4) { newCredits.push(...block); block = []; }
  }
  const currentWeeklyStreak = last === current || last === shift(current, -7) ? run : 0;
  return { currentDailyStreak, currentWeeklyStreak, bestWeeklyStreak, thisWeekCount: counts.get(current) ?? 0, newCredits };
}

export function canFreeze(data: Fitness, key: string, today: string) {
  const logged = (d: string) => data.rows.some(row => row.dateKey === d);
  return data.streakFreezesRemaining > 0 && key >= shift(today, -7) && key < today &&
    !logged(key) && !data.frozen.includes(key) && logged(shift(key, -1)) &&
    (key === shift(today, -1) || logged(shift(key, 1)));
}

export type Change = { goal: number } | { freeze: string } | { entry: CheckIn };
export function changeFitness(data: Fitness, change: Change, today: string): Fitness {
  const next = { ...data };
  if ("goal" in change) {
    if (!Number.isInteger(change.goal) || change.goal < 1 || change.goal > 7) throw new Error("Choose 1–7 workouts.");
    next.weeklyWorkoutGoal = change.goal;
  } else if ("freeze" in change) {
    if (!canFreeze(data, change.freeze, today)) throw new Error("Choose one missed day after a check-in.");
    next.frozen = [...data.frozen, change.freeze];
    next.streakFreezesRemaining--;
  } else {
    const { dateKey } = change.entry;
    if (dateKey > today || dateKey < shift(today, -7) || shift(dateKey, 0) !== dateKey) throw new Error("Choose today or the past seven days.");
    const old = data.rows.find(row => row.dateKey === dateKey);
    const row = old ? { ...change.entry, id: old.id, createdAt: old.createdAt } : change.entry;
    next.rows = [row, ...data.rows.filter(r => r.dateKey !== dateKey)];
    if (data.frozen.includes(dateKey)) {
      next.frozen = data.frozen.filter(key => key !== dateKey);
      next.streakFreezesRemaining++;
    }
  }
  const { newCredits } = streaks(next, today);
  next.creditedWeeks = [...data.creditedWeeks, ...newCredits];
  next.streakFreezesRemaining = Math.min(3, next.streakFreezesRemaining + newCredits.length / 4);
  return next;
}
