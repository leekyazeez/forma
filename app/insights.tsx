import { Pulse } from "../mobile/Motion.tsx";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Compare from "../mobile/Compare.tsx";
import { ChevronDown, Flame } from "../mobile/icons.ts";
import { longestSeries, periodStats, series, type Metric, type Period } from "../mobile/insights.ts";
import { Sheet } from "../mobile/NutritionUI.tsx";
import { streaks } from "../mobile/streaks.ts";
import { font, methodIds } from "../mobile/theme.ts";
import { useTheme } from "../mobile/ThemeProvider.tsx";
import { useTracker } from "../mobile/tracker.tsx";
import { Trends } from "../mobile/TrendPanel.tsx";
import { GlassCard, ScreenContainer, SegmentedPill } from "../mobile/ui.tsx";
import { useToday } from "../mobile/useToday.ts";
import { Sparkline, TopHeader } from "../mobile/Visuals.tsx";

export default function Insights() {
  const { color, ui, methods } = useTheme();
  const { entries, preferences, nutrition, fitness } = useTracker();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; metric?: string }>();
  const comparing = params.view === "compare";
  const options: Metric[] = [...methodIds, "weight", "calories"];
  const metric = options.find(k => k === params.metric) ?? preferences.primaryMethod;
  const [period, setPeriod] = useState<Period>("seven");
  const [menu, show] = useState(false);
  const today = useToday();
  const imperial = preferences.units === "imperial";
  const points = useMemo(() => series(metric, entries, nutrition.logs, imperial).filter(p => p.day <= today),
    [entries, nutrition.logs, metric, imperial, today]);
  const { currentDailyStreak, currentWeeklyStreak } = streaks(fitness, today);
  const longest = longestSeries(fitness, today);
  const { value, delta } = periodStats(points, today, period);
  const label = (k: Metric) => k === "weight" ? "Weight" : k === "calories" ? "Calories" : methods[k].title;
  const unit = metric === "weight" ? imperial ? " lb" : " kg" : metric === "calories" ? " kcal" : "%";
  const format = (n?: number) => n === undefined ? "—" : n.toFixed(metric === "calories" ? 0 : 1) + unit;
  const big = { ...ui.title, fontSize: 31, fontFamily: font.extra };
  const eyebrow = { ...ui.hint, fontFamily: font.bold, letterSpacing: 1.3, fontSize: 11 };
  const header = <TopHeader compare={() => router.setParams({ view: "compare" })}>
    <SegmentedPill value={comparing ? "compare" : "trends"} options={[["trends", "Trends"], ["compare", "Compare"]]}
      onSelect={view => router.setParams({ view })} />
  </TopHeader>;
  if (comparing) return <Compare header={header} />;
  return <ScreenContainer resetOnFocus>
    {header}
    <View style={{ gap: 3 }}>
      <Text accessibilityRole="header" style={[big, { fontSize: 38 }]}>Insights</Text>
      <Text style={ui.body}>Trends. Totals. Records.</Text>
    </View>
    <GlassCard style={{ gap: 15 }}>
      <View style={ui.between}>
        <Text style={ui.heading}>{metric === "weight" ? "Weight" : metric === "calories" ? "Daily intake" : "Body fat"}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={"Metric: " + label(metric)} onPress={() => show(true)}
          style={[ui.row, { borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: color.faint }]}>
          <Text style={ui.label}>{label(metric)}</Text><ChevronDown size={15} color={color.textPrimary}/>
        </Pressable>
      </View>
      <View style={ui.row}>
        {["LATEST", "PREVIOUS"].map((heading, i) => <View key={heading} style={{ flex: 1 }}>
          <Text style={[eyebrow, !i && { color: color.accentGreen }]}>{heading}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[big, { color: i ? color.textSecondary : color.accentGreen, fontSize: metric === "calories" ? 23 : 28 }]}>
            {format(points.at(-1-i)?.value)}
          </Text>
        </View>)}
      </View>
      <Sparkline points={points} />
      {!!points.length && <View style={ui.between}>
        <Text style={ui.hint}>{points[0]?.day}</Text><Text style={ui.hint}>{points.at(-1)?.day}</Text>
      </View>}
    </GlassCard>
    <GlassCard style={ui.block}>
      <View style={ui.between}>
        <View>
          <Text style={eyebrow}>CURRENT STREAK</Text>
          <Text style={big}>{currentDailyStreak} {currentDailyStreak === 1 ? "day" : "days"}</Text>
          <Text style={ui.hint}>{currentWeeklyStreak}-week workout streak</Text>
        </View>
        <View style={{ backgroundColor: color.faint, borderRadius: 32, padding: 15 }}>
          <Pulse active={currentDailyStreak > 0}><Flame size={28} color={color.orange} /></Pulse>
        </View>
      </View>
      <Text style={ui.body}>Longest series is {longest} {longest === 1 ? "day" : "days"}.</Text>
    </GlassCard>
    <GlassCard style={{ gap: 13 }}>
      <SegmentedPill<Period> options={[["seven","7 Days"],["week","Week"],["month","Month"],["year","Year"]]} value={period} onSelect={setPeriod} />
      <Text style={eyebrow}>AVERAGE · {label(metric).toUpperCase()}</Text>
      <View style={[ui.between, { flexWrap: "wrap" }]}>
        <Text style={big}>{format(value)}</Text>
        {delta !== undefined && <Text style={[ui.label, { color: delta < 0 ? color.accentGreen : color.accent }]}>
          {delta > 0 ? "+" : ""}{format(delta)} {delta < 0 ? "↘" : delta > 0 ? "↗" : "→"}
        </Text>}
      </View>
      <Text style={ui.hint}>{value === undefined ? "No logs in this period." : delta === undefined ? "No previous period to compare." :
        "Compared with the previous " + ({ seven: "7 days", week: "week", month: "month", year: "year" })[period] + "."}</Text>
    </GlassCard>
    <Trends entries={entries} today={today}/>
    {menu && <Sheet title="Choose metric" close={() => show(false)}>
      {options.map(k => <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: metric === k }}
        style={{ padding: 14, borderRadius: 18, backgroundColor: k === metric ? color.mint : color.faint }}
        onPress={() => { router.setParams({ metric: k }); show(false); }}>
        <Text style={ui.label}>{label(k)}</Text>
      </Pressable>)}
    </Sheet>}
  </ScreenContainer>;
}
