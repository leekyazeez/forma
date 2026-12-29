import { PressableScale } from "./Motion.tsx";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet, type ViewProps } from "react-native";
import { useTheme } from "./ThemeProvider.tsx";
import { useEffect, useId, useRef, type ComponentRef, type ReactNode } from "react";
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView,
  Text, View, useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsFocused, useScrollToTop } from "expo-router";
import { Check, type LucideIcon } from "./icons.ts";
import { font, methodIds, wideBreakpoint } from "./theme.ts";
import type { Method } from "../src/index.ts";

export function ScreenContainer({ children, form = false, scrollEnabled = true, resetOnFocus = false }: {
  scrollEnabled?: boolean; children: ReactNode; form?: boolean; resetOnFocus?: boolean;
}) {
  const { ui, color } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const sky = "sky" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scroll);
  useEffect(() => {
    if (focused && resetOnFocus) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [focused, resetOnFocus]);
  return <SafeAreaView style={ui.screen} edges={["top", "left", "right"]} aria-hidden={!focused}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs><LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color.topGlow} /><Stop offset="0.8" stopColor={color.background} />
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={"url(#" + sky + ")"} />
      </Svg>
    </View>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={form && Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        scrollEnabled={scrollEnabled}
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[ui.page, width >= wideBreakpoint && ui.widePage, { paddingBottom: 112 + bottom }]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function PillButton({ label, onPress, icon: Icon, disabled, danger, secondary, name }: {
  label: string; onPress(): void; icon?: LucideIcon; disabled?: boolean; danger?: boolean; secondary?: boolean; name?: string;
}) {
  const { color, ui } = useTheme();
  return <PressableScale accessibilityRole="button" accessibilityLabel={name} disabled={disabled} onPress={onPress}
    style={[ui.button, secondary && { backgroundColor: color.faint }, danger && { backgroundColor: color.danger }, disabled && ui.pressed]}>
    {Icon && <Icon size={20} color={color.onAccent} strokeWidth={2.3} />}
    <Text style={[ui.buttonText, secondary && { color: color.textPrimary }]}>{label}</Text>
  </PressableScale>;
}

export function SegmentedPill<T extends string | number>({ options, value, onSelect, disabled }: {
  options: readonly [T, string][]; value: T; onSelect(choice: T): void; disabled?: boolean;
}) {
  const { color, ui } = useTheme();
  return <View style={ui.segments}>
    {options.map(([key, label]) => <Pressable key={key} accessibilityRole="radio"
      aria-checked={value === key} disabled={disabled}
      onPress={() => onSelect(key)}
      style={({ pressed }) => [ui.segment, key === value && ui.segmentActive, pressed && ui.pressed]}>
      <Text style={[ui.segmentText, key === value && { color: color.accent, fontFamily: font.bold }]}>{label}</Text>
    </Pressable>)}
  </View>;
}

export function MethodPicker({ value, onSelect, disabled }: {
  value: Method; onSelect(method: Method): void; disabled?: boolean;
}) {
  const { color, ui, methods } = useTheme();
  return <View style={ui.pickers}>
    {methodIds.map(id => {
      const { icon: Icon, title, ink, tint, detail } = methods[id];
      const selected = id === value;
      return <Pressable key={id} accessibilityRole="radio" accessibilityLabel={title + ", " + detail}
        aria-checked={selected} onPress={() => onSelect(id)} disabled={disabled}
        style={({ pressed }) => [ui.picker, selected && { backgroundColor: tint, borderColor: ink }, pressed && ui.pressed]}>
        <Icon color={selected ? ink : color.textSecondary} size={21} />
        <Text style={[ui.pickerName, selected && { color: ink }]}>{title}</Text>
        {selected && <View style={[ui.checked, { backgroundColor: ink }]}><Check size={10} color={color.onAccent} strokeWidth={3} /></View>}
      </Pressable>;
    })}
  </View>;
}

export function MethodBadge({ method }: { method: Method }) {
  const { ui, methods } = useTheme();
  const { tint, ink, title, color: dot } = methods[method];
  return <View style={[ui.badge, { backgroundColor: tint }]}>
    <View style={[ui.dot, { backgroundColor: dot }]} />
    <Text style={[ui.badgeText, { color: ink }]}>{title}</Text>
  </View>;
}

export const unitOptions: ["metric" | "imperial", string][] = [["metric", "Metric"], ["imperial", "Imperial"]];

export { PillButton as Button, SegmentedPill as Segment };

export function GlassCard({ style, ...props }: ViewProps) {
  const { ui, color } = useTheme();
  return <View {...props} style={[ui.card, { backgroundColor: color.glass, borderColor: color.glassEdge }, style]} />;
}
