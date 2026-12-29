import { GlassCard } from "./ui.tsx";
import { PrivateModal as Modal } from "./PrivacyLockGate.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChartNoAxesCombined, Check, ChevronDown } from "./icons.ts";
import { LineChart } from "react-native-chart-kit/v2";
import type { MeasurementEntry, Method } from "../src/index.ts";
import { trendRows, localDay, type ChartRow } from "./trends.ts";
import { font, methodIds, themedStyles } from "./theme.ts";

const periods = [7, 30, 90, 0];
const periodLabel = (days: number) => days ? days + " days" : "All time";

function Plot({ rows, selected }: { rows: ChartRow[]; selected: Method[] }) {
  const { color, methods, mode } = useTheme();
  const styles = sheets[mode];
  const [width, setWidth] = useState(0);
  const plotted = selected.filter(id => rows.some(row => row[id] !== null));
  const start = rows[0]!.time;
  const end = rows[rows.length - 1]!.time;
  const sameDay = localDay(start) === localDay(end);
  const formatDate = new Intl.DateTimeFormat("en-US", sameDay
    ? { hour: "numeric", minute: "2-digit", second: rows.length > 1 && +end - +start < 60_000 ? "2-digit" : undefined }
    : { month: "short", day: "numeric" });
  const values = rows.map(r => (r.navy ?? r.deurenberg ?? r.jacksonPollock3)!);
  const min = Math.max(0, Math.floor(Math.min(...values)) - 1);
  const max = Math.min(100, Math.ceil(Math.max(...values)) + 1);
  return <View style={styles.graph} onLayout={event => setWidth(Math.floor(event.nativeEvent.layout.width))}>
    {/* Mount a fresh axis when the domain changes. A tab switch can interrupt Chart Kit's deferred label update. */}
    {width > 0 && <LineChart key={min + ":" + max}
      accessibilityLabel={"Body fat trend for " + plotted.map(id => methods[id].title).join(", ")}
      width={width} height={207} data={rows} xKey="time"
      series={plotted.map(id => ({ yKey: id, color: methods[id].color, label: methods[id].title, strokeWidth: 2.7 }))}
      connectNulls curve="linear" decimation={false} legend={false} showDots
      dots={{ radius: 4.5, fill: "series", stroke: "background", strokeWidth: 1.5 }}
      yDomain={{ min, max, nice: true }} formatYLabel={y => Number(y.toFixed(1)) + "%"}
      formatXLabel={time => time instanceof Date ? formatDate.format(time) : String(time)}
      labelStrategy="skip" labelMinGap={14} showHorizontalGridLines showVerticalGridLines={false}
      theme={{ background: color.card, plotBackground: color.card, grid: color.chartGrid, axis: color.border,
        text: color.chartLabel, mutedText: color.chartLabel, typography: { axisLabelSize: 11, fontFamily: font.medium } }}
    />}
  </View>;
}

export function Trends({ entries, today }: { entries: MeasurementEntry[]; today: string }) {
  const { color, ui, methods, mode } = useTheme();
  const styles = sheets[mode];
  const [selected, setSelected] = useState<Method[]>(methodIds);
  const [period, setPeriod] = useState(0);
  const [picker, setPicker] = useState(false);
  const rows = useMemo(() => {
    const start = new Date(today + "T00:00:00");
    start.setDate(start.getDate() - period + 1);
    return trendRows(entries, selected, period ? start.getTime() : undefined);
  }, [entries, selected, period, today]);

  function toggle(method: Method) {
    setSelected(current => {
      if (!current.includes(method)) return [...current, method];
      return current.length > 1 ? current.filter(id => id !== method) : methodIds;
    });
  }

  return <GlassCard style={styles.panel}>
    <View style={ui.between}>
      <Text style={ui.heading}>Body fat trends</Text>
      <Pressable accessibilityRole="button" onPress={() => setPicker(true)} hitSlop={7}
        style={({ pressed }) => [styles.period, pressed && ui.pressed]}>
        <Text style={styles.periodLabel}>{periodLabel(period)}</Text>
        <ChevronDown size={15} color={color.textPrimary} />
      </Pressable>
    </View>
    <View style={styles.chips}>
      {methodIds.map(id => {
        const { short, color: dot, tint, ink } = methods[id];
        const on = selected.includes(id);
        return <Pressable key={id} onPress={() => toggle(id)} accessibilityRole="checkbox"
          aria-checked={on} accessibilityLabel={short} hitSlop={3}
          style={({ pressed }) => [styles.chip, on && { backgroundColor: tint, borderColor: tint }, pressed && ui.pressed]}>
          <View style={[ui.dot, { backgroundColor: on ? dot : color.inactive }]} />
          <Text style={[styles.chipText, on && { color: ink }]}>{short}</Text>
        </Pressable>;
      })}
    </View>
    {rows.length > 0 ? <Plot rows={rows} selected={selected} /> :
      <View style={styles.empty}>
        <View style={styles.grid} pointerEvents="none">
          {[0, 1, 2, 3].map(i => <View key={i} style={styles.line} />)}
        </View>
        <View style={styles.emptyIcon}><ChartNoAxesCombined color={color.accent} size={26} strokeWidth={1.7} /></View>
        <Text style={styles.emptyTitle}>{entries.length ? "No matching readings" : "No trends yet"}</Text>
        {entries.length
          ? <Pressable accessibilityRole="button" hitSlop={10} onPress={() => { setPeriod(0); setSelected(methodIds); }}>
              <Text style={[ui.label, { color: color.accent }]}>Reset filters</Text>
            </Pressable>
          : <Text style={[ui.body, styles.centered]}>Log your first measurement to see your trend.</Text>}
      </View>}
    <Modal visible={picker} transparent animationType="fade" onRequestClose={() => setPicker(false)}>
      <Pressable style={styles.scrim} onPress={() => setPicker(false)}>
        <View style={[ui.card, styles.menu]}>
          <Text style={ui.heading}>Time period</Text>
          {periods.map(days => <Pressable key={days} accessibilityRole="radio" aria-checked={days === period}
            onPress={() => { setPeriod(days); setPicker(false); }} style={[ui.between, styles.item]}>
            <Text style={ui.label}>{periodLabel(days)}</Text>
            {days === period && <Check size={20} color={color.accent} />}
          </Pressable>)}
        </View>
      </Pressable>
    </Modal>
  </GlassCard>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  panel: { gap: 14, paddingBottom: 12 },
  period: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: color.background, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8 },
  periodLabel: { fontSize: 13, color: color.textPrimary, fontFamily: font.semibold },
  chips: { flexDirection: "row", gap: 7, flexWrap: "wrap" },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 20, borderColor: color.border, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontFamily: font.semibold, fontSize: 13, color: color.textSecondary },
  graph: { height: 207 },
  empty: { alignItems: "center", justifyContent: "center", minHeight: 192, gap: 6 },
  grid: { ...StyleSheet.absoluteFill, justifyContent: "space-evenly" },
  line: { height: 1, backgroundColor: color.chartGrid },
  emptyIcon: { borderRadius: 17, padding: 12, marginBottom: 5, backgroundColor: color.mint },
  emptyTitle: { fontSize: 16, letterSpacing: -0.25, fontFamily: font.bold, color: color.textPrimary },
  centered: { textAlign: "center", maxWidth: 218 },
  scrim: { flex: 1, backgroundColor: color.overlay, alignItems: "center", justifyContent: "center", padding: 24 },
  menu: { width: "100%", maxWidth: 360, padding: 22, gap: 12 },
  item: { minHeight: 44 },
}));
