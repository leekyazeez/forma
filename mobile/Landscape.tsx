import { useTheme } from "./ThemeProvider.tsx";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

/** Irregular treelines in three planes, drawn once rather than one view per tree. */
function treeLine(count: number, height: number, slope: number) {
  let path = "";
  for (let i = 0; i < count; i++) {
    const x = 425 - (i / count) * 270;
    const y = 267 - slope * (1 - i / count) ** 1.5 + Math.sin(i * 0.31) * 2;
    const h = height * (0.35 + Math.sin(i * 79.1) ** 2 * 0.7) * (1 - i / count * 0.6);
    const w = h * 0.16;
    path += `M${x} ${y - h}l${w * 0.5} ${h * 0.4}h${-w * 0.24}l${w * 0.48} ${h * 0.29}h${-w * 0.3}l${w * 0.56} ${h * 0.31}V270H${x - w}V${y}l${w * 0.56} ${-h * 0.31}h${-w * 0.3}l${w * 0.48} ${-h * 0.29}h${-w * 0.24}Z`;
  }
  return path;
}
const distant = treeLine(125, 16, 84);
const forest = treeLine(80, 39, 59);
const near = treeLine(46, 61, 28);

export function Landscape() {
  const { color } = useTheme();
  const [ratio, setRatio] = useState(1.65);
  const w = 260 * ratio;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={({ nativeEvent: { layout } }) => {
    if (layout.height) setRatio(layout.width / layout.height);
  }}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${w} 260`} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0.1" y2="1">
          <Stop offset="0" stopColor={color.sky} />
          <Stop offset="0.5" stopColor={color.horizon} />
          <Stop offset="1" stopColor={color.water} />
        </LinearGradient>
        <LinearGradient id="haze" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={color.hero} />
          <Stop offset="0.27" stopColor={color.hero} stopOpacity={0.98} />
          <Stop offset="0.48" stopColor={color.hero} stopOpacity={0.72} />
          <Stop offset="0.73" stopColor={color.hero} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height="260" fill="url(#sky)" />
      <Circle cx={w * 0.78} cy={80} r={49} fill={color.halo} opacity={0.27} />
      <Circle cx={w * 0.78} cy={80} r={37} fill={color.sun} />
      <G transform={`translate(${w * 0.6} 48)`} stroke={color.birds} fill="none" strokeWidth={1.5} strokeLinecap="round">
        <Path d="M0 0q5 -1 8 3q2 -5 8 -6 M20 11q4 0 6 3q3 -4 7 -4 M33 -10q3 0 5 2q2 -3 5 -3" />
      </G>
      <G transform={`scale(${w / 420} 1)`}>
        <Path fill={color.cloud} opacity={0.58} d="M179 88 Q215 80 244 86L298 89H165ZM316 64Q358 58 410 62L478 65H307ZM225 97Q288 91 380 95L405 98Z" />
        <Path fill={color.peak} d="M0 162L180 119L213 123L262 103L275 107L293 101L339 127L366 105L420 92V260H0Z" />
        <Path fill={color.ridge} d="M0 142L161 132L210 152L247 136L261 134L286 123L307 130L323 126L346 112L359 109L393 83L403 87L420 77V260H0Z" />
        <Path fill={color.hill} d="M0 181Q199 111 224 133T278 157L298 149L312 151L356 132L373 128L400 111L420 114V260H0Z" />
        <Path fill={color.valley} d="M0 176L155 152L181 156L211 146L236 154L247 164L262 166L291 181L325 168L340 159L368 155L391 142L421 132V260H0Z" />
        <Path fill={color.lake} d="M0 176L249 176Q294 191 351 181L420 167V260H0Z" />
        <Path fill={color.reflection} opacity={0.76} d="M162 186H330L284 191L331 192L271 197L300 198L221 206H146Z" />
        <Path fill={color.shore} d="M0 168Q230 169 268 203Q326 211 375 228L420 225V260H0Z" />
        <Path d={distant} fill={color.distant} />
        <Path d={forest} fill={color.forest} />
        <Path d={near} fill={color.near} />
      </G>
      <Rect width={w} height="260" fill="url(#haze)" />
    </Svg>
  </View>;
}
