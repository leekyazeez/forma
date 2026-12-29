import { useTracker } from "./tracker.tsx";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Line, Path, Stop } from "react-native-svg";
import { useRouter } from "expo-router";
import { MenuButton } from "./Onboarding.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { mondayIndex, shift } from "./streaks.ts";
import type { Point } from "./insights.ts";
import { font } from "./theme.ts";

export function TopHeader({ children, compare }: { children: ReactNode; compare(): void }) {
  const { color, ui } = useTheme();
  const router = useRouter();
  const {profile} = useTracker();
  const button = { borderRadius: 24, padding: 10, borderWidth: 1, backgroundColor: color.glass, borderColor: color.glassEdge };
  return <View style={ui.between}>
    <Pressable style={[button,{width:42,height:42,padding:0,alignItems:"center",justifyContent:"center",backgroundColor:color.avatar}]} accessibilityRole="button" accessibilityLabel="Open History and Settings" onPress={() => router.navigate("/history")}>
      <Text style={[ui.label,{color:color.avatarInk,fontFamily:font.extra}]}>{profile.initials || "ME"}</Text>
    </Pressable>
    <View style={{ flex: 1, maxWidth: 250 }}>{children}</View>
    <MenuButton compare={compare}/>
  </View>;
}

export function ProgressRing({ fraction, children, warm }: { fraction: number; children: ReactNode; warm: boolean }) {
  const { color } = useTheme();
  const id = "ring" + useId().replace(/\W/g, "");
  const progress = useRef(new Animated.Value(0)).current;
  const [amount, set] = useState(0);
  useEffect(() => {
    progress.setValue(0); set(0);
    const listener = progress.addListener(({ value }) => set(value));
    const animation = Animated.timing(progress, { toValue: Math.min(1, Math.max(0, fraction)),
      duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => { animation.stop(); progress.removeListener(listener); };
  }, [progress, fraction, warm]);
  const length = 2 * Math.PI * 101;
  return <View style={{ alignItems: "center", justifyContent: "center", width: 232, height: 232 }}>
    <Svg width={232} height={232} style={{ position: "absolute" }}>
      <Defs><LinearGradient id={id} x1="0" x2="1" y1="0" y2="1">
        <Stop offset="0" stopColor={warm ? color.orange : color.cyanEnd} />
        <Stop offset="1" stopColor={warm ? color.orange : color.accent} />
      </LinearGradient></Defs>
      <Circle cx={116} cy={116} r={101} stroke={color.ringTrack} strokeWidth={12} fill="none" />
      <Circle cx={116} cy={116} r={114} stroke={color.chartLabel} strokeDasharray={[1.4, 10.54]} opacity={0.45} strokeWidth={3} fill="none" />
      {amount > 0 && <Circle cx={116} cy={116} r={101} stroke={`url(#${id})`} strokeWidth={12}
        strokeLinecap="round" strokeDasharray={[length, length]} strokeDashoffset={length * (1 - amount)}
        transform="rotate(-90 116 116)" fill="none" />}
    </Svg>
    {children}
  </View>;
}

export function Sparkline({ points, week, target, mini, warm }: {
  points: Point[]; week?: string; target?: number; mini?: boolean; warm?: boolean;
}) {
  const { color, ui } = useTheme();
  const id = "fill" + useId().replace(/\W/g, "");
  const [width, resize] = useState(300);
  const h = mini ? 40 : week ? 85 : 140;
  const ink = warm ? color.orange : color.accent;
  const start = week ? shift(week, -mondayIndex(week)) : undefined;
  const days = start ? Array.from({ length: 7 }, (_, i) => shift(start, i)) : [];
  const map = new Map(points.map(p => [p.day, p]));
  const data = week ? days.flatMap(day => map.get(day) ?? []) : points;
  const latest = data.at(-1);
  const values = data.map(p => p.value);
  if (target !== undefined) values.push(target);
  const low = values.length ? Math.min(...values) : 0, high = values.length ? Math.max(...values) : 1;
  const y = (n: number) => high === low ? h / 2 : 9 + (high - n) * (h - 18) / (high - low);
  const x = (i: number) => (i + 0.5) * width / 7;
  const firstDay = data[0]?.day;
  const elapsed = (day: string) => Date.parse(day) - Date.parse(firstDay ?? day);
  const span = latest ? elapsed(latest.day) : 0;
  const coords = data.map((p,i) => ({
    x: week ? x(days.indexOf(p.day)) : data.length === 1 ? width / 2 :
      7 + (width - 14) * (span ? elapsed(p.day) / span : i / (data.length - 1)), y: y(p.value),
  }));
  const first = coords[0], last = coords.at(-1);
  const path = coords.map((p,i) => {
    const prev = coords[i - 1];
    if (!prev) return `M${p.x} ${p.y}`;
    const mid = (prev.x + p.x) / 2;
    return `C${mid} ${prev.y} ${mid} ${p.y} ${p.x} ${p.y}`;
  }).join(" ");
  return <View onLayout={e => resize(e.nativeEvent.layout.width)} style={{ gap: 5 }}>
    {week && <View style={{ flexDirection: "row" }}>{days.map((d,i) =>
      <View key={d} style={{ flex: 1, alignItems: "center" }}>
        <Text style={[ui.hint, { fontFamily: font.bold, textAlign: "center", width: 29, lineHeight: 27, borderRadius: 14, overflow: "hidden" },
          d === week && { backgroundColor: color.highlight, color: color.markerText }]}>{"MTWTFSS"[i]}</Text>
      </View>)}</View>}
    <View style={{ height: h, justifyContent: "center" }}>
      <Svg width="100%" height={h}>
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={ink} stopOpacity={0.27} /><Stop offset="1" stopColor={ink} stopOpacity={0} />
        </LinearGradient></Defs>
        {!mini && Array.from({ length: 7 }, (_, i) => <Line key={i} x1={x(i)} x2={x(i)} y1={0} y2={h} stroke={color.glassEdge} />)}
        {!mini && (target !== undefined || !latest) && <Line x1={0} x2={width} y1={target === undefined ? h/2 : y(target)}
          y2={target === undefined ? h/2 : y(target)} stroke={color.textSecondary} opacity={0.6} strokeDasharray="3 5" />}
        {first && last && <>
          <Path d={path + ` L${last.x} ${h} L${first.x} ${h} Z`} fill={`url(#${id})`} />
          <Path d={path} fill="none" stroke={ink} strokeWidth={mini ? 2 : 3} strokeLinecap="round" />
          <Circle cx={last.x} cy={last.y} r={mini ? 4 : 5} fill={color.card} stroke={color.highlight} strokeWidth={2.4} />
        </>}
      </Svg>
      {!latest && <Text style={[ui.hint, { position: "absolute", alignSelf: "center", backgroundColor: color.card,
        borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, overflow: "hidden" }]}>{mini ? "No trends yet" : week ? "No logs this week" : "No entries yet"}</Text>}
    </View>
  </View>;
}
