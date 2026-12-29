import { PressableScale } from "./Motion.tsx";
import { useState } from "react";
import { Text, View } from "react-native";
import { randomUUID } from "expo-crypto";
import { useTracker } from "./tracker.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { GlassCard } from "./ui.tsx";
import { CheckInCard } from "./CheckIns.tsx";
import { Sheet } from "./NutritionUI.tsx";
import { ChevronRight, Dumbbell } from "./icons.ts";
import { font } from "./theme.ts";
import { shift } from "./streaks.ts";

export function WorkoutDots({ today }: { today: string }) {
  const { fitness, updateFitness } = useTracker();
  const { color, ui } = useTheme();
  const [open, show] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  const first = today.slice(0, 7) + "-01";
  const month = new Date(first + "T12:00:00").toLocaleDateString("en-US", { month: "short" });
  const rows = fitness.rows.filter(row => row.dateKey.startsWith(first.slice(0, 7)));
  const count = rows.filter(r => r.status === "workout").length;
  const days = Array.from({ length: 31 }, (_, i) => shift(first, i)).filter(d => d.slice(0, 7) === first.slice(0, 7));
  const logged = rows.find(r => r.dateKey === today);
  async function check() {
    wait(true); fail(false);
    try {
      await updateFitness({ entry: { id: randomUUID(), dateKey: today, createdAt: new Date().toISOString(), status: "workout", tag: null, note: null } });
    } catch { fail(true); } finally { wait(false); }
  }
  return <GlassCard style={{ gap: 12 }}>
    <View style={ui.between}>
      <PressableScale accessibilityRole="button" accessibilityLabel="Workouts" onPress={() => show(true)} style={[ui.row, { minHeight: 38 }]}>
        <Dumbbell size={20} color={color.accentGreen} /><Text style={ui.label}>Workouts</Text><ChevronRight size={16} color={color.textSecondary}/>
      </PressableScale>
      <PressableScale accessibilityRole="button" disabled={busy} onPress={logged ? () => show(true) : check}
        style={{ backgroundColor: logged ? color.faint : color.accentGreen, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 22 }}>
        <Text style={[ui.label, { fontSize: 13, color: logged ? color.accentGreen : color.onAccent }]}>
          {logged ? logged.status === "rest" ? "Rest day" : "Checked in ✓" : "Check In"}
        </Text>
      </PressableScale>
    </View>
    <PressableScale accessibilityRole="button" accessibilityLabel="Open workout calendar" style={{ gap: 12 }} onPress={() => show(true)}>
      <View style={ui.between}>
        <Text style={[ui.title, { fontFamily: font.extra }]}>{month} <Text style={{ color: color.textSecondary, fontFamily: font.medium }}>{first.slice(0, 4)}</Text></Text>
        <Text style={ui.hint}>{count} {count === 1 ? "Workout" : "Workouts"}</Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 7 }}>
        {days.map(day => {
          const status = rows.find(row => row.dateKey === day)?.status;
          const fill = status === "workout" ? color.accentGreen : status === "rest" ? color.textSecondary :
            fitness.frozen.includes(day) ? color.ice : color.border;
          return <View key={day} style={{ width: "9.09%", alignItems: "center" }}>
            <View style={{ width: 18, height: 18, borderRadius: 10, alignItems: "center", justifyContent: "center",
              borderWidth: day === today ? 2 : 0, borderColor: color.highlight }}>
              {(!(day === today) || status) && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: fill, opacity: day > today ? 0.45 : 1 }}/>}
            </View>
          </View>;
        })}
      </View>
    </PressableScale>
    {error && <Text style={ui.error}>Couldn’t save. Please try again.</Text>}
    {open && <Sheet title="Workouts" close={() => show(false)}><CheckInCard today={today}/></Sheet>}
  </GlassCard>;
}
