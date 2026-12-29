import { PrivateModal as Modal } from "./PrivacyLockGate.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Path, Rect, Text as Label } from "react-native-svg";
import { consistency, type Guide } from "./guides.ts";
import { Button } from "./ui.tsx";
import { font, themedStyles } from "./theme.ts";

const side = "M97 37 L96 48 Q95 52 77 56 Q66 58 64 70 L57 99 L45 134 Q43 146 50 145 L58 134 L70 105 L76 81 Q86 97 82 111 Q73 128 75 145 L80 188 Q76 201 85 233 L79 241 Q76 246 96 244 L97 229 L99 190 L105 147";


export function BodyDiagram({ guide }: { guide: Guide }) {
  const { color } = useTheme();
  const accent = color.marker;
  const [left, top, width] = guide.tape ?? [0, 0, 0];
  const [x, y, angle] = guide.pinch ?? (guide.tape ? [left + width, top + 3, 0] : [105, 7, 0]);
  const labelY = Math.max(25, y);
  return <Svg width="100%" height={220} viewBox="0 0 260 254" accessibilityLabel={guide.title + ", " + guide.label}>
    <G fill={color.silhouette} stroke={color.outline} strokeWidth={1.5} strokeLinejoin="round">
      <Path d={side + " L105 37Z"} />
      <Path d={side + " L105 37Z"} transform="translate(210 0) scale(-1 1)" />
      <Rect x={101} y={39} width={8} height={108} stroke="none" />
      <Path d="M90 23 Q89 7 105 7 Q121 7 120 23 Q118 43 105 44 Q92 43 90 23Z" />
      {guide.back ? <Path d="M105 53V112 M80 70Q96 75 99 87 M130 70Q114 75 111 87 M105 146V133" fill="none" />
        : <Path d="M97 24H99 M111 24H113 M101 34Q105 36 109 34 M104 110H106 M79 72Q93 85 103 76 M131 72Q117 85 107 76" fill="none" />}
    </G>
    {guide.tape && <G transform={`translate(${left} ${top})`}>
      <Path d={guide.siteKey === "neck" ? "M0 0Q11 5 22 0V6Q11 11 0 6Z" : `M0 0H${width}V6H0Z`} fill={accent} />
      {Array.from({length: Math.floor(width / 5)}, (_, i) =>
        <Path key={i} d={`M${i*5+2} 2v3`} stroke={color.onAccent} />)}
    </G>}
    {guide.pinch && <G transform={`translate(${x} ${y}) rotate(${angle})`}>
      <Circle r={12} fill={color.pinch} stroke={accent} />
      <Path d="M-2 -7V7M2 -7V7" stroke={accent} strokeWidth={2.6} strokeLinecap="round" />
    </G>}
    {guide.siteKey === "height" && <Path d="M82 7H128 M42 7V244M36 7H48M36 244H48" stroke={accent} strokeWidth={2} />}
    <Path d={`M${x + (guide.pinch ? 12 : 0)} ${y} L177 ${labelY} H188`} stroke={accent} strokeWidth={1.5} fill="none" />
    <Circle cx={188} cy={labelY} r={2.5} fill={accent} />
    <Label x={194} y={labelY+4} fontSize={13} fontWeight="bold" fill={color.siteLabel}>{guide.label}</Label>
    <Label x={185} y={231} fontSize={11} fill={color.textSecondary}>{guide.back ? "BACK" : "FRONT"}</Label>
  </Svg>;
}

export function MeasurementGuideModal({ sites, close }: { sites: Guide[]; close(): void }) {
  const { color, ui, mode } = useTheme();
  const s = sheets[mode];
  const [index, setIndex] = useState(0);
  const guide = sites[index]!;
  const extra = guide.pinch ? "Place the caliper jaws 1 cm below your fingers. Hold the fold and read after 1–2 seconds."
    : guide.tape ? "Keep the tape snug without compressing the skin." : "";
  return <Modal transparent animationType="fade" onRequestClose={close}>
    <View style={s.overlay}>
      <View style={[ui.card, s.sheet]} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={s.content} contentInsetAdjustmentBehavior="automatic">
          <Text style={ui.hint}>HOW TO MEASURE</Text>
          <Text style={ui.title} accessibilityRole="header">{guide.title}</Text>
          {sites.length > 1 && <View style={s.tabs}>{sites.map((site, i) =>
            <Pressable key={site.siteKey} accessibilityRole="tab" aria-selected={i === index}
              onPress={() => setIndex(i)} style={[s.tab, i === index && { backgroundColor: color.mint }]}>
              <Text style={s.tabText}>{site.title}</Text>
            </Pressable>)}</View>}
          <View style={s.diagram}>
            {guide.imageAsset ? <Image source={guide.imageAsset} resizeMode="contain" style={s.image} /> : <BodyDiagram guide={guide} />}
          </View>
          {[...guide.tips, ...(extra ? [extra] : [])].map(tip =>
            <View key={tip} style={s.tip}><Text style={s.tabText}>•</Text><Text style={[ui.body,s.copy]}>{tip}</Text></View>)}
          <Text style={ui.hint}>{consistency}</Text>
        </ScrollView>
        <Button label="Done" onPress={close} />
      </View>
    </View>
  </Modal>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: color.overlay, alignItems: "center", justifyContent: "center", padding: 16 },
  sheet: { maxWidth: 410, width: "100%", maxHeight: "90%", gap: 14 },
  content: { gap: 10 },
  diagram: { backgroundColor: color.background, borderRadius: 16, paddingVertical: 6 },
  image: { width: "100%", height: 220 },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 3 },
  tab: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 11 },
  tabText: { fontSize: 13, color: color.accent, fontFamily: font.bold },
  tip: { flexDirection: "row", gap: 8 },
  copy: { flex: 1, color: color.textPrimary },
}));
