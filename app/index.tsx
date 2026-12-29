import { Awards } from "../mobile/Awards.tsx";
import { PressableScale, Pulse } from "../mobile/Motion.tsx";
import { getDashboardStatusMessage } from "../mobile/awardsConfig.ts";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { entryMetrics, goalProgress, groupByMethod, kgToPounds } from "../src/index.ts";
import { useToday } from "../mobile/useToday.ts";
import { useTheme } from "../mobile/ThemeProvider.tsx";
import { useTracker } from "../mobile/tracker.tsx";
import { ArrowLeftRight, ChartNoAxesCombined, ChevronRight, Flame, Scale, Target, type LucideIcon } from "../mobile/icons.ts";
import { font, formatPercent } from "../mobile/theme.ts";
import { latestRange } from "../mobile/trends.ts";
import { GlassCard, ScreenContainer, SegmentedPill } from "../mobile/ui.tsx";
import { ProgressRing, Sparkline, TopHeader } from "../mobile/Visuals.tsx";
import { series } from "../mobile/insights.ts";
import { resolveTargets, summarizeDailyNutrition } from "../mobile/nutrition.ts";
import { CaloriesCard } from "../mobile/NutritionUI.tsx";
import { streaks } from "../mobile/streaks.ts";
import { WorkoutDots } from "../mobile/WorkoutDots.tsx";
import { Goals } from "../mobile/Goals.tsx";

export default function Dashboard() {
  const { color, ui, methods } = useTheme();
  const { entries, preferences: { primaryMethod, units, goals }, fitness, nutrition } = useTracker();
  const router = useRouter();
  const today = useToday();
  const [metric, setMetric] = useState<"fat" | "energy">("fat");
  const energy = metric === "energy";
  const groups = useMemo(() => groupByMethod(entries), [entries]);
  const range = useMemo(() => latestRange(entries), [entries]);
  const latest = groups[primaryMethod][0]?.bodyFatPercentage;
  const baseline = groups[primaryMethod].at(-1)?.bodyFatPercentage;
  const goal = goals?.bodyFat;
  const primary = methods[primaryMethod];
  const weightEntry = entries.find(e => entryMetrics(e).weightKg !== undefined);
  const composition = weightEntry && entryMetrics(weightEntry);
  const unit = units === "imperial" ? "lb" : "kg";
  const mass = (kg?: number) => kg === undefined ? "—" : String(Number((unit === "kg" ? kg : kgToPounds(kg)).toFixed(1)));
  const { currentDailyStreak, thisWeekCount } = streaks(fitness, today);
  const status = getDashboardStatusMessage({
    streak: currentDailyStreak, remaining: fitness.weeklyWorkoutGoal - thisWeekCount,
    checked: fitness.rows.find(r => r.dateKey === today)?.status,
    drop: !energy && baseline !== undefined && latest !== undefined ? baseline - latest : undefined,
  });
  const intake = summarizeDailyNutrition(nutrition.logs, today);
  const target = resolveTargets(nutrition.targets)?.calories;
  const body = useMemo(() => series(primaryMethod, entries, [], false), [primaryMethod, entries]);
  const points = energy ? series("calories", [], nutrition.logs, false) : body;
  const compare = () => router.navigate("/insights?view=compare");
  const insights = (key: string) => router.navigate({ pathname: "/insights", params: { metric: key, view: "trends" } });
  const log = () => router.navigate({ pathname: "/log", params: { method: primaryMethod } });
  const progress = energy ? target ? intake.calories / target : 0 :
    latest === undefined ? 0 : goal && baseline !== undefined ? goalProgress(baseline, latest, goal) : latest / 100;
  const subtitle = energy ? target ? "of " + target.toLocaleString() + " kcal" : "Calories logged" :
    goal && latest !== undefined ? "Goal " + formatPercent(goal) + (progress === 1 ? " · Reached" :
      " · " + Math.abs(goal - latest).toFixed(1) + " pts to go") : latest === undefined ? "No reading yet" : "Latest estimate";
  const tiles = [
    ["Streak", String(currentDailyStreak), "days"], ["Calories", intake.calories.toLocaleString(), "kcal"],
    ["Weight", mass(composition?.weightKg), unit], ["Lean", mass(composition?.leanMassKg), unit], ["Fat", mass(composition?.fatMassKg), unit],
  ] as const;
  function bento(title: string, Icon: LucideIcon, value: string, hint: string, action: () => void) {
    return <PressableScale accessibilityRole="button" accessibilityLabel={title} onPress={action} style={{ flex: 1 }}>
      <GlassCard style={{ padding: 14, flex: 1, gap: 9 }}>
        <View style={[ui.row, { gap: 5 }]}>
          <Icon size={17} color={color.accent}/><Text style={[ui.label, { flex: 1, fontSize: 14 }]}>{title}</Text>
          <ChevronRight size={15} color={color.textSecondary}/>
        </View>
        {title === "Insights" ? <Sparkline mini points={body.slice(-14)}/> :
          <Text adjustsFontSizeToFit numberOfLines={1} style={[ui.title, { fontSize: 25 }]}>{value}</Text>}
        <Text style={ui.hint}>{hint}</Text>
      </GlassCard>
    </PressableScale>;
  }
  return <ScreenContainer resetOnFocus>
    <TopHeader compare={compare}>
      <SegmentedPill<"fat" | "energy"> options={[["fat","Body Fat"],["energy","Calories"]]} value={metric} onSelect={setMetric} />
    </TopHeader>
    <View style={{ alignItems: "center", gap: 9 }}>
      <PressableScale accessibilityRole="button" accessibilityLabel={energy ? "Show body fat" : "Show calories"}
        onPress={() => setMetric(energy ? "fat" : "energy")}>
        <ProgressRing fraction={progress} warm={energy}>
          <Text style={[ui.label, { color: energy ? color.orange : color.accent, letterSpacing: 0.3 }]}>{energy ? "Calories" : primary.title}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[ui.title, { fontFamily: font.extra, fontSize: 48, maxWidth: 170, letterSpacing: -2 }]}>
            {energy ? intake.calories.toLocaleString() : latest === undefined ? "—" : formatPercent(latest)}
          </Text>
          <Text style={[ui.hint, { fontSize: 12, textAlign: "center", width: 158 }]}>{subtitle}</Text>
        </ProgressRing>
      </PressableScale>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.hint,{maxWidth:"100%",color:color.textPrimary,
        backgroundColor:color.glass,paddingHorizontal:14,paddingVertical:7,borderRadius:20,overflow:"hidden"}]}>{status}</Text>
      {range?.day === today && <View style={[ui.row, { backgroundColor: color.glass, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 22 }]}>
        <Text style={ui.hint}>Today’s range</Text><Text style={[ui.label, { fontSize: 13 }]}>{formatPercent(range.min)} – {formatPercent(range.max)}</Text>
      </View>}
      {!energy && latest === undefined && <PressableScale accessibilityRole="button" onPress={log} style={{ backgroundColor: color.mint, paddingVertical: 9, paddingHorizontal: 18, borderRadius: 26 }}>
        <Text style={[ui.label, { color: color.accent }]}>Log measurement</Text>
      </PressableScale>}
    </View>
    <View style={{ flexDirection: "row", gap: 5 }}>
      {tiles.map(([label, value, suffix], i) => <GlassCard key={label} style={{ flex: 1, padding: 2, paddingVertical: 10, gap: 3, borderRadius: 16, alignItems: "center" }}>
        {i === 0 ? <Pulse active={currentDailyStreak > 0}><Flame color={color.orange} size={16} /></Pulse> : <Text style={[ui.hint, { fontSize: 11, lineHeight: 16 }]}>{i === 1 ? "Energy" : label}</Text>}
        <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.label, { fontSize: 16, fontFamily: font.bold, letterSpacing: -0.6 }]}>{value}</Text>
        <Text style={[ui.hint, { fontSize: 11, lineHeight: 14 }, !i && { color: color.orange }]}>{i ? suffix : label}</Text>
      </GlassCard>)}
    </View>
    <GlassCard style={{ padding: 13 }}>
      <Sparkline points={points} week={today} target={energy ? target : goal} />
    </GlassCard>
    <WorkoutDots today={today}/>
    <View style={[ui.row, { alignItems: "stretch", gap: 12 }]}>
      <Goals>{show => bento("Goals", Target, goal ? formatPercent(goal) : "—", "Body Fat Goal", show)}</Goals>
      {bento("Weight", Scale, composition ? mass(composition.weightKg) + " " + unit : "—",
        composition ? mass(composition.leanMassKg) + " " + unit + " lean" : "Latest weight", () => insights("weight"))}
    </View>
    <View style={[ui.row, { alignItems: "stretch", gap: 12 }]}>
      {bento("Compare", ArrowLeftRight, String(entries.length), entries.length === 1 ? "Saved reading" : "Saved readings", compare)}
      {bento("Insights", ChartNoAxesCombined, "", primary.title + " trend", () => insights(primaryMethod))}
    </View>
    <Awards/>
    <CaloriesCard today={today}/>
  </ScreenContainer>;
}
