import { PressableScale } from "./Motion.tsx";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { randomUUID } from "expo-crypto";
import { useTheme } from "./ThemeProvider.tsx";
import { useTracker } from "./tracker.tsx";
import { canFreeze, mondayIndex, shift, streaks, type Change, type CheckIn } from "./streaks.ts";
import { CalendarDays } from "./icons.ts";

const monthStart = (day: string) => day.slice(0, 7) + "-01";
const format = (key: string, options: Intl.DateTimeFormatOptions) =>
  new Date(key + "T12:00:00").toLocaleDateString("en-US", options);

export function CheckInCard({ today }: { today: string }) {
  const { ui, color } = useTheme();
  const { fitness, updateFitness } = useTracker();
  const [selected, select] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const stats = useMemo(() => streaks(fitness, today), [fitness, today]);
  const rows = useMemo(() => new Map(fitness.rows.map(r => [r.dateKey, r])), [fitness.rows]);
  const goal = fitness.weeklyWorkoutGoal;
  const date = selected ?? today;
  const row = rows.get(date);
  const first = monthStart(date);
  const prev = shift(first, -1);
  const next = monthStart(shift(first, 31));
  const start = shift(first, -mondayIndex(first));
  const editable = date >= shift(today, -7) && date <= today;
  const weekCount = stats.currentWeeklyStreak;
  const remaining = fitness.streakFreezesRemaining;

  async function save(change: Change) {
    if (busy) return;
    setError("");
    setBusy(true);
    try { await updateFitness(change); }
    catch { setError("Couldn’t save this check-in. Try again."); }
    finally { setBusy(false); }
  }
  function log(status: CheckIn["status"], tag: string | null = null) {
    void save({ entry: { id: row?.id ?? randomUUID(), dateKey: date, status, tag, note: row?.note ?? null,
      createdAt: row?.createdAt ?? new Date().toISOString() } });
  }
  function pill(label: string, action: () => void, active = false, grow = false, name = label) {
    return <PressableScale key={name} accessibilityRole="button" accessibilityLabel={name} disabled={busy}
      onPress={action} style={{ backgroundColor: active ? color.accent : color.faint,
        flexGrow: grow ? 1 : 0, paddingHorizontal: 9, minHeight: grow ? 44 : 36,
        justifyContent: "center", alignItems: "center", borderRadius: 20, opacity: busy ? 0.7 : 1 }}>
      <Text style={[ui.label, { fontSize: 13, color: active ? color.onAccent : color.textPrimary }]}>{label}</Text>
    </PressableScale>;
  }
  const wrap = [ui.row, { flexWrap: "wrap" as const, gap: 6 }];
  const palette = {
    workout: [color.accent, color.onAccent], rest: [color.border, color.textPrimary],
    freeze: [color.ice, color.onIce], empty: [color.card, color.textSecondary],
  } as const;
  function calendarDay(key: string) {
    const kind = rows.get(key)?.status ?? (fitness.frozen.includes(key) ? "freeze" : "empty");
    const [backgroundColor, ink] = palette[kind];
    const future = key > today;
    return <View key={key} style={{ width: "14.2857%", padding: 2 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={key + " " + kind} accessibilityState={{ selected: date === key }}
        disabled={future || busy} onPress={() => select(key)}
        style={{ height: 40, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor,
          opacity: future ? 0.35 : 1, borderWidth: key === date ? 2 : 1,
          borderColor: key === date ? color.textPrimary : kind === "empty" ? color.border : backgroundColor }}>
        <Text style={[ui.label, { color: ink, fontSize: 13, textDecorationLine: key === today ? "underline" : "none" }]}>
          {Number(key.slice(-2))}
        </Text>
      </Pressable>
    </View>;
  }
  return <View style={ui.block}>
    <View style={ui.between}>
      <Text style={ui.heading}>Daily Check-In</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!selected }}
        onPress={() => select(selected ? undefined : today)} style={[ui.row, { minHeight: 40 }]}>
        <CalendarDays size={17} color={color.accent} />
        <Text style={[ui.label, { color: color.accent }]}>{selected ? "Close" : "Calendar"}</Text>
      </Pressable>
    </View>
    <View style={[ui.between, { flexWrap: "wrap" }]}>
      <Text style={ui.label}>{stats.thisWeekCount}/{goal} workouts this week</Text>
      <View style={{ borderRadius: 14, paddingVertical: 4, paddingHorizontal: 9, backgroundColor: color.mint }}>
        <Text style={[ui.hint, { color: color.accent }]}>{weekCount}-week streak</Text>
      </View>
    </View>
    <View style={{ backgroundColor: color.faint, borderRadius: 8, height: 7 }}>
      <View style={{ height: 7, borderRadius: 8, backgroundColor: color.accent,
        width: `${Math.min(100, 100 * stats.thisWeekCount / goal)}%` }} />
    </View>
    <Text style={ui.hint}>{stats.currentDailyStreak}-day streak · Best {stats.bestWeeklyStreak} {stats.bestWeeklyStreak === 1 ? "week" : "weeks"} · {remaining} {remaining === 1 ? "freeze" : "freezes"}</Text>
    {selected && <>
      <View style={ui.between}>
        {pill("‹", () => select(prev), false, false, "Previous month")}
        <Text style={ui.label}>{format(first, { month: "long", year: "numeric" })}</Text>
        {next <= today ? pill("›", () => select(next), false, false, "Next month") : <View style={{ width: 30 }} />}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {["M", "T", "W", "T", "F", "S", "S"].map((day, i) =>
          <Text key={i} style={[ui.hint, { width: "14.2857%", textAlign: "center" }]}>{day}</Text>)}
        {Array.from({ length: 42 }, (_, i) => shift(start, i)).filter(key => key < next).map(key =>
          key < first ? <View key={key} style={{ width: "14.2857%" }} /> : calendarDay(key))}
      </View>
      <View style={wrap}>
        {(["workout", "rest", "freeze", "empty"] as const).map(kind => <View key={kind} style={[ui.row, { gap: 4 }]}>
          <View style={{ width: 12, height: 12, borderRadius: 4, borderWidth: 1, borderColor: color.border,
            backgroundColor: palette[kind][0] }} />
          <Text style={ui.hint}>{{ workout: "Workout", rest: "Rest", freeze: "Freeze", empty: "Empty" }[kind]}</Text>
        </View>)}
      </View>
      <Text style={ui.label}>{format(date, { weekday: "long", month: "short", day: "numeric" })}</Text>
    </>}
    {row && <Text style={ui.label}>{row.status === "rest" ? "Rest day logged" : "Workout logged"}{row.tag ? " · " + row.tag : ""}</Text>}
    {fitness.frozen.includes(date) && <Text style={ui.hint}>Freeze used. Log this day to return it.</Text>}
    {editable && <>
      {(!row || selected) && <View style={wrap}>
        {row?.status !== "workout" && pill("Check In Workout", () => log("workout"), true, true)}
        {row?.status !== "rest" && pill("Log Rest Day", () => log("rest"), false, true)}
      </View>}
      {row?.status === "workout" && <View style={wrap}>
        {["Lifting", "Cardio", "Walk", "Other"].map(tag => pill(tag, () => log("workout", row.tag === tag ? null : tag), row.tag === tag))}
      </View>}
      {canFreeze(fitness, date, today) && pill("Use Streak Freeze", () => void save({ freeze: date }))}
    </>}
    {!!error && <Text accessibilityRole="alert" style={ui.error}>{error}</Text>}
    {selected && <>
      <Text style={ui.hint}>Edit today or the previous 7 days. A freeze bridges one missed day. Earn one every 4 weeks you meet your goal in a row, up to 3.</Text>
      <Text style={ui.label}>Weekly workout goal · Mon–Sun</Text>
      <View style={wrap}>{[1,2,3,4,5,6,7].map(n => pill(String(n), () => void save({ goal: n }), goal === n, true, "Goal " + n))}</View>
    </>}
  </View>;
}
