import { groupByMethod, type MeasurementEntry } from "../src/index.ts";
import { longestSeries } from "./insights.ts";
import { streaks, type Fitness } from "./streaks.ts";

export const awards = [
  ["first_checkin", "Day One", "Log your first workout", "accentGreen"],
  ["streak_3", "Heating Up", "Check in 3 days in a row", "accentOrange"],
  ["streak_7", "Unstoppable", "Keep a 7-day streak", "accentOrange"],
  ["streak_30", "Locked In", "Keep a 30-day streak", "accentYellow"],
  ["weekly_goal_1", "Target Hit", "Reach your weekly workout goal", "accentGreen"],
  ["first_measure", "Baseline", "Save a body fat reading", "accent"],
  ["first_drop", "Moving the Needle", "Drop 1 percentage point from a method’s baseline", "accent"],
  ["first_photo", "Receipts", "Attach a progress photo", "accentYellow"],
  ["first_food", "Fueled", "Log your first meal", "accentOrange"],
] as const;
export type AwardId = typeof awards[number][0];
export type Unlocks = Partial<Record<AwardId,string>>;
export type History = { fitness: Fitness; entries: MeasurementEntry[]; nutrition: { logs: readonly unknown[] } };

export function earnedAwards({fitness, entries, nutrition}: History, today: string) {
  const longest = longestSeries(fitness, today);
  const dropped = Object.values(groupByMethod(entries)).some(group => {
    const sorted = [...group].sort((a,b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
    const start = sorted[0];
    return start && sorted.slice(1).some(e => start.bodyFatPercentage - e.bodyFatPercentage >= 1 - 1e-10);
  });
  const earned: Record<AwardId, boolean> = {
    first_checkin: fitness.rows.some(r => r.status === "workout" && r.dateKey <= today),
    streak_3: longest >= 3, streak_7: longest >= 7, streak_30: longest >= 30,
    weekly_goal_1: streaks(fitness, today).bestWeeklyStreak > 0,
    first_measure: entries.length > 0, first_drop: dropped,
    first_photo: entries.some(e => Object.values(e.rawInputs.photos ?? {}).some(Boolean)),
    first_food: nutrition.logs.length > 0,
  };
  return awards.map(a => a[0]).filter(id => earned[id]);
}

export function isRecord(entry: MeasurementEntry, prior: MeasurementEntry[], goal?: number) {
  const values = groupByMethod(prior)[entry.method].map(e => e.bodyFatPercentage);
  const value = entry.bodyFatPercentage;
  return values.every(v => value < v) ||
    (goal !== undefined && values.every(v => Math.abs(value - goal) < Math.abs(v - goal)));
}

export function totalXp({fitness, entries, nutrition}: History, unlocked: Unlocks) {
  return fitness.rows.filter(r => r.status === "workout").length * 25 + entries.length * 20 +
    nutrition.logs.length * 10 + awards.filter(([id]) => unlocked[id]).length * 50;
}

export function calculateLevelFromXp(xp: number) {
  const step = 250;
  return { level: Math.floor(xp / step) + 1, progress: (xp % step) / step, remaining: step - xp % step };
}

export function getDashboardStatusMessage(state: {
  streak: number; remaining: number; checked?: "workout" | "rest"; drop?: number;
}) {
  if (state.checked === "rest") return "✓ Rest day · Recovery counts";
  if (state.remaining <= 0) return "✓ Weekly workout goal reached";
  if (state.remaining === 1) return "1 workout left to hit your weekly goal";
  if (state.checked) return "✓ Checked in today · " + state.streak + "-day streak";
  if (state.streak >= 2) return "🔥 " + state.streak + "-day streak · Keep it going";
  if (state.drop !== undefined && state.drop >= 0.1) return "↓ " + state.drop.toFixed(1) + " pts from baseline";
  return "Ready for a fresh check-in?";
}
