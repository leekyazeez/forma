import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Image, PanResponder, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "expo-router";
import { font, themedStyles } from "./theme.ts";
import { useTheme } from "./ThemeProvider.tsx";
import { horizontalDrag, revealFraction } from "./slider.ts";

type Photo = { uri: string; timestamp: string };
type Props = {
  before: Photo; after: Photo; label: string;
  onDraggingChange(active: boolean): void;
};

const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export function PhotoCompareSlider({ before, after, label, onDraggingChange }: Props) {
  const { mode } = useTheme();
  const styles = sheets[mode];
  const focused = useIsFocused();
  const [width, setWidth] = useState(0);
  const [percent, setPercent] = useState(50);
  const [fraction] = useState(() => new Animated.Value(0.5));
  const position = useRef(0.5);
  const active = useRef(false);

  const drag = useMemo(() => {
    let start = 0.5;
    function move(dx: number) {
      if (!active.current) return;
      position.current = revealFraction(start, dx, width);
      fraction.setValue(position.current);
    }
    function end() {
      if (!active.current) return;
      active.current = false;
      onDraggingChange(false);
      setPercent(Math.round(position.current * 100));
    }
    const responder = PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.numberActiveTouches === 1 && horizontalDrag(g.dx, g.dy),
      onPanResponderGrant: (_, g) => {
        active.current = true;
        start = position.current;
        onDraggingChange(true);
        move(g.dx);
      },
      onPanResponderMove: (_, g) => move(g.dx),
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
      onPanResponderTerminationRequest: () => false,
    });
    return { responder, end };
  }, [fraction, width, onDraggingChange]);

  // Restore scrolling on interruption, tab changes, rotation or photo replacement.
  useEffect(() => {
    if (!focused) drag.end();
    return drag.end;
  }, [drag, focused]);

  const edge = Animated.multiply(fraction, width);
  const inset = Math.min(24, width / 2);
  const handle = edge.interpolate({ inputRange: [inset, Math.max(inset + 1, width - inset)],
    outputRange: [inset, width - inset], extrapolate: "clamp" });

  return <View style={styles.frame} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    <Image source={{ uri: after.uri }} resizeMode="cover" style={StyleSheet.absoluteFill} />
    {/* Only the mask changes width. Both images always fill the same frame. */}
    <Animated.View style={[styles.mask, { width: edge }]}>
      <Image source={{ uri: before.uri }} resizeMode="cover" style={{ width, height: "100%" }} />
    </Animated.View>
    <Animated.View pointerEvents="none" style={[styles.divider, { left: edge }]} />
    <View pointerEvents="none" style={styles.captions}>
      <Text style={styles.caption}>Before — {date(before.timestamp)}</Text>
      <Text style={styles.caption}>After — {date(after.timestamp)}</Text>
    </View>
    <Animated.View {...drag.responder.panHandlers} style={[styles.grip, { left: handle }]}
      accessible accessibilityRole="adjustable" accessibilityLabel={label + " before photo visible"}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: percent + "%" }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        position.current = revealFraction(position.current, nativeEvent.actionName === "increment" ? 10 : -10, 100);
        fraction.setValue(position.current);
        setPercent(Math.round(position.current * 100));
      }}>
      <Text pointerEvents="none" style={styles.arrows}>‹ ›</Text>
    </Animated.View>
  </View>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  frame: { width: "100%", maxWidth: 480, alignSelf: "center", aspectRatio: 0.8, overflow: "hidden",
    borderRadius: 16, backgroundColor: color.viewer },
  mask: { position: "absolute", top: 0, bottom: 0, left: 0, overflow: "hidden" },
  divider: { position: "absolute", top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: color.photoText,
    boxShadow: "0 0 4px " + color.photoOverlay },
  captions: { position: "absolute", top: 10, left: 8, right: 8, flexDirection: "row", justifyContent: "space-between", gap: 4 },
  caption: { color: color.photoText, backgroundColor: color.photoOverlay, borderRadius: 9, padding: 6,
    flexShrink: 1, fontFamily: font.semibold, fontSize: 11 },
  grip: { position: "absolute", top: "50%", width: 48, height: 48, borderRadius: 24, marginLeft: -24, marginTop: -24,
    alignItems: "center", justifyContent: "center", backgroundColor: color.accent, borderColor: color.photoText,
    borderWidth: 2, boxShadow: "0 1px 6px " + color.photoOverlay },
  arrows: { fontSize: 25, lineHeight: 29, fontFamily: font.bold, color: color.onAccent },
}));
