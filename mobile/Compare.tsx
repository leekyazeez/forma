import { GlassCard } from "./ui.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { ComparePhotos } from "./Photos.tsx";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { compareEntries, cmToInches, kgToPounds, type MeasurementEntry } from "../src/index.ts";
import { useTracker } from "./tracker.tsx";
import { themedStyles } from "./theme.ts";
import { PillButton, MethodBadge, ScreenContainer } from "./ui.tsx";

const rows = [
  ["bodyFatPercentage", "Body fat"], ["waistCm", "Waist"], ["weightKg", "Weight"],
  ["fatMassKg", "Fat mass"], ["leanMassKg", "Lean mass"],
] as const;
const date = (entry: MeasurementEntry) => new Date(entry.timestamp).toLocaleString("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit",
});

export default function Compare({ header }: { header: React.ReactNode }) {
  const { color, ui, methods, mode } = useTheme();
  const styles = sheets[mode];
  const { entries, preferences } = useTracker();
  const router = useRouter();
  const [dragging, setDragging] = useState(false);
  const [pair, setPair] = useState<string[]>([]);
  const [picker, setPicker] = useState<"A" | "B">();
  const title = <Text style={ui.title} accessibilityRole="header">Compare any two dates</Text>;
  if (entries.length < 2) return <ScreenContainer>{header}{title}
    <GlassCard style={[ui.block]}>
      <Text style={ui.body}>Log at least 2 entries to compare progress.</Text>
      <PillButton label="Log measurement" onPress={() => router.navigate("/log")} />
    </GlassCard>
  </ScreenContainer>;

  const selected = entries.filter(e => pair.includes(e.id));
  const { earlier, later, differentMethods, start, end, days, delta } = selected.length === 2
    ? compareEntries(selected[1]!, selected[0]!) : compareEntries(entries.at(-1)!, entries[0]!);
  const imperial = preferences.units === "imperial";
  const other = picker === "A" ? later : earlier;
  return <ScreenContainer scrollEnabled={!dragging}>{header}{title}
    <View style={ui.row}>
      {([["A", earlier], ["B", later]] as const).map(([key, entry]) =>
        <Pressable key={key} accessibilityRole="button" accessibilityLabel={"Choose entry " + key}
          onPress={() => setPicker(picker === key ? undefined : key)}
          style={[ui.card, ui.block, styles.choice, picker === key && styles.active]}>
          <Text style={[ui.label, { color: color.accent }]}>Entry {key}  ⌄</Text>
          <MethodBadge method={entry.method} />
          <Text style={ui.hint}>{date(entry)}</Text>
          <Text style={ui.heading}>{entry.bodyFatPercentage.toFixed(1)}%</Text>
        </Pressable>)}
    </View>
    {picker && <GlassCard style={[ui.block]}>
      <Text style={ui.hint}>Choose a reading. The earlier one will appear first.</Text>
      {entries.filter(e => e.id !== other.id).map(e =>
        <Pressable key={e.id} accessibilityRole="button" style={[ui.between, styles.line]}
          onPress={() => { setPair([other.id, e.id]); setPicker(undefined); }}>
          <View style={{ flex: 1 }}>
            <Text style={ui.label}>{methods[e.method].title}</Text>
            <Text style={ui.hint}>{date(e)}</Text>
          </View>
          <Text style={ui.label}>{e.bodyFatPercentage.toFixed(1)}%</Text>
        </Pressable>)}
    </GlassCard>}
    <ComparePhotos a={earlier} b={later} onDraggingChange={setDragging} />
    {differentMethods && <GlassCard style={[styles.warning]}>
      <Text style={ui.label}>Different methods</Text>
      <Text style={ui.body}>These methods use different formulas. Changes may reflect method bias rather than real progress.</Text>
    </GlassCard>}
    <GlassCard style={[ui.block]}>
      <View style={ui.between}>
        <Text style={ui.heading}>{days} {days === 1 ? "day" : "days"} apart</Text>
        <Text style={ui.hint}>B minus A</Text>
      </View>
      {rows.map(([key, label]) => {
        const a = start[key], b = end[key], change = delta(key);
        if (a === undefined && b === undefined) return null;
        const percent = key === "bodyFatPercentage", waist = key === "waistCm";
        const unit = percent ? "%" : waist ? imperial ? " in" : " cm" : imperial ? " lb" : " kg";
        const factor = !imperial || percent ? 1 : waist ? cmToInches(1) : kgToPounds(1);
        const value = (n?: number) => n === undefined ? "—" : (n * factor).toFixed(1) + unit;
        const diff = change === undefined ? undefined : Number((change * factor).toFixed(2));
        return <View key={key} style={[styles.line, ui.block]}>
          <View style={ui.between}>
            <Text style={ui.label}>{label}</Text>
            <Text style={[ui.label, { color: !diff ? color.textSecondary : diff > 0 ? color.increase : color.accent }]}>
              {diff === undefined ? "—" : (diff > 0 ? "+" : "") + diff.toFixed(2) + (percent ? " pp" : unit)}
            </Text>
          </View>
          <View style={ui.row}>
            <Text style={[ui.body, styles.column]}>A   {value(a)}</Text>
            <Text style={[ui.body, styles.column]}>B   {value(b)}</Text>
          </View>
        </View>;
      })}
      <Text style={ui.hint}>Body fat change is in percentage points (pp). A dash means the measurement wasn’t logged.</Text>
    </GlassCard>
  </ScreenContainer>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  choice: { flex: 1, padding: 13, alignSelf: "stretch", alignItems: "flex-start" },
  active: { borderColor: color.accent, backgroundColor: color.mint },
  warning: { backgroundColor: color.warning, borderColor: color.warningBorder, gap: 5 },
  line: { paddingVertical: 10, borderTopWidth: 1, borderColor: color.border },
  column: { flex: 1, backgroundColor: color.background, borderRadius: 8, padding: 8 },
}));
