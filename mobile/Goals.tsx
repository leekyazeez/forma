import { PrivateModal as Modal } from "./PrivacyLockGate.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { cmToInches, entryMetrics, goalProgress, inchesToCm } from "../src/index.ts";
import { decimal } from "./measurements.ts";
import { themedStyles } from "./theme.ts";
import { useTracker } from "./tracker.tsx";
import { Button } from "./ui.tsx";

function Meter({ label, unit, values, target }: {
  label: string; unit: string; values: number[]; target: number;
}) {
  const { ui, mode } = useTheme();
  const styles = sheets[mode];
  const first = values.at(-1), latest = values[0];
  const format = (v: number) => Number(v.toFixed(2)) + unit;
  const progress = first === undefined || latest === undefined ? 0 : goalProgress(first, latest, target);
  return <View style={{ gap: 6 }}>
    <View style={ui.between}>
      <Text style={ui.label}>{label}</Text>
      <Text style={ui.hint}>Goal {format(target)}</Text>
    </View>
    {latest === undefined || first === undefined ? <Text style={ui.hint}>No reading yet</Text> : <>
      <View accessibilityRole="progressbar" accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
      <Text style={ui.hint}>First {format(first)}   ·   Latest {format(latest)}</Text>
    </>}
  </View>;
}

export function Goals({ children }: { children: (show: () => void) => ReactNode }) {
  const { color, ui, methods, mode } = useTheme();
  const styles = sheets[mode];
  const { entries, preferences: { goals, primaryMethod, units }, updatePreferences } = useTracker();
  const [open, setOpen] = useState(false);
  const [fat, setFat] = useState("");
  const [waist, setWaist] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const imperial = units === "imperial";
  const length = imperial ? cmToInches : (v: number) => v;
  const unit = imperial ? " in" : " cm";
  const original = goals?.waistCm === undefined ? "" : String(Number(length(goals.waistCm).toFixed(4)));

  async function save() {
    const next: { bodyFat?: number; waistCm?: number } = {};
    if (fat.trim()) {
      next.bodyFat = decimal(fat);
      if (!(next.bodyFat > 0 && next.bodyFat < 100)) return setError("Enter a body fat target above 0 and below 100%.");
    }
    if (waist.trim()) {
      const n = decimal(waist);
      if (!Number.isFinite(n) || n <= 0) return setError("Enter a waist target greater than zero.");
      next.waistCm = waist === original && goals?.waistCm !== undefined ? goals.waistCm : imperial ? inchesToCm(n) : n;
    }
    setPending(true);
    try {
      await updatePreferences({ goals: next });
      setOpen(false);
    } catch {
      setError("Couldn’t save goals. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <>
    {children(() => {
      setFat(String(goals?.bodyFat ?? "")); setWaist(original); setError(""); setOpen(true);
    })}
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => { if (!pending) setOpen(false); }}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          <View style={[ui.card, styles.modal]}>
            <View style={ui.between}>
              <Text style={ui.heading}>Set Goal</Text>
              <Pressable accessibilityRole="button" hitSlop={10} disabled={pending} onPress={() => setOpen(false)}>
                <Text style={ui.label}>Cancel</Text>
              </Pressable>
            </View>
    {goals?.bodyFat !== undefined && <Meter label={methods[primaryMethod].short + " body fat"} unit="%"
      values={entries.filter(e => e.method === primaryMethod).map(e => e.bodyFatPercentage)} target={goals.bodyFat} />}
    {goals?.waistCm !== undefined && <Meter label="Waist" unit={unit} target={length(goals.waistCm)}
      values={entries.flatMap(e => {
        const cm = entryMetrics(e).waistCm;
        return cm === undefined ? [] : [length(cm)];
      })} />}
            <Text style={ui.body}>Progress starts at your first reading. Body fat follows your primary method. Clear a target to remove it.</Text>
            {([["Target body fat (%)", fat, setFat], ["Target waist (" + unit.trim() + ")", waist, setWaist]] as const)
              .map(([label, value, change]) => <View style={ui.block} key={label}>
                <Text style={ui.label}>{label}</Text>
                <TextInput style={[ui.label, styles.input]} accessibilityLabel={label} keyboardType="decimal-pad"
                  inputMode="decimal" placeholderTextColor={color.placeholder} placeholder="Optional" editable={!pending} value={value} onChangeText={change} />
              </View>)}
            {!!error && <Text style={ui.error}>{error}</Text>}
            <Button label="Save goals" disabled={pending} onPress={save} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  </>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  edit: { backgroundColor: color.mint, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 14 },
  track: { height: 8, backgroundColor: color.faint, borderRadius: 5 },
  fill: { height: 8, borderRadius: 5, backgroundColor: color.accent },
  overlay: { flex: 1, backgroundColor: color.overlay },
  center: { flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 18 },
  modal: { width: "100%", maxWidth: 460, gap: 16 },
  input: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: color.border },
}));
