import { RewardEffects } from "./Rewards.tsx";
import { useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { PrivateModal } from "./PrivacyLockGate.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { useTracker } from "./tracker.tsx";
import { GlassCard, PillButton } from "./ui.tsx";
import { Carrot } from "./icons.ts";
import { resolveTargets, summarizeDailyNutrition } from "./nutrition.ts";
import type { NutritionChange } from "./nutritionStore.ts";
import { decimal } from "./measurements.ts";

export function numberOf(input: string) {
  const n = decimal(input);
  return Number.isFinite(n) && n <= 1000000 ? n : NaN;
}
export function useSubmission(close: () => void) {
  const { updateNutrition } = useTracker();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(change: NutritionChange) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try { await updateNutrition(change); close(); }
    catch { setError("Couldn’t save changes. Please try again."); }
    finally { pending.current = false; setBusy(false); }
  }
  return { submit, busy, error, setError };
}

export function Sheet({ title, close, children, busy }: { title: string; close(): void; children: ReactNode; busy?: boolean }) {
  const { color, ui } = useTheme();
  return <PrivateModal transparent animationType="fade" onRequestClose={() => { if (!busy) close(); }}>
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 12, backgroundColor: color.overlay }}>
      <View accessibilityViewIsModal style={[ui.card, { width: "100%", maxWidth: 510, maxHeight: "86%", padding: 0 }]}>
        <View style={[ui.between, { paddingHorizontal: 18, paddingVertical: 10 }]}>
          <Text style={ui.heading} accessibilityRole="header">{title}</Text>
          <Action label="Close" onPress={close} disabled={busy} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 20, gap: 10 }}>
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
    <RewardEffects/>
  </PrivateModal>;
}

export function Field({ label, value, set, text = false, hint }: {
  label: string; value: string; set(v: string): void; text?: boolean; hint?: string;
}) {
  const { ui, color, mode } = useTheme();
  return <View style={{ flexGrow: 1, flexShrink: 1, gap: 4, minWidth: 0 }}>
    <Text style={ui.hint}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={set} keyboardAppearance={mode}
      placeholderTextColor={color.placeholder} placeholder={hint} maxLength={text ? 100 : 12}
      keyboardType={text ? "default" : "decimal-pad"}
      style={[ui.body, { backgroundColor: color.background, color: color.textPrimary, borderColor: color.border,
        borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, minHeight: 44, minWidth: 0 }]} />
  </View>;
}
export function Action({ label, onPress, danger, disabled, selected, name }: {
  label: string; onPress(): void; danger?: boolean; disabled?: boolean; selected?: boolean; name?: string;
}) {
  const { ui, color } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={name ?? label} onPress={onPress} disabled={disabled}
    style={({ pressed }) => ({ opacity: pressed || disabled ? 0.55 : 1, minHeight: 40, paddingHorizontal: 10, minWidth: 39, alignItems: "center",
      justifyContent: "center", borderRadius: 14, backgroundColor: selected ? color.accent : danger ? color.invalid : color.mint })}>
    <Text style={[ui.label, { fontSize: 13, color: selected ? color.onAccent : danger ? color.danger : color.accent }]}>{label}</Text>
  </Pressable>;
}
export function Bar({ amount, target, ink }: { amount: number; target?: number; ink?: string }) {
  const { color } = useTheme();
  const ratio = target ? Math.min(1, amount / target) : 0;
  return <View style={{ height: 7, backgroundColor: color.faint, borderRadius: 5 }}>
    <View style={{ height: 7, width: `${ratio * 100}%`, borderRadius: 5, backgroundColor: ink ?? color.accent }} />
  </View>;
}
export function CaloriesCard({ today }: { today: string }) {
  const { color, ui } = useTheme();
  const { nutrition } = useTracker();
  const router = useRouter();
  const totals = summarizeDailyNutrition(nutrition.logs, today);
  const target = resolveTargets(nutrition.targets);
  const left = (target?.calories ?? 0) - totals.calories;
  const go = (action: string) => router.navigate({ pathname: "/nutrition", params: { action } });
  return <GlassCard style={{ gap: 14 }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Today's Calories" onPress={() => go("today")} style={{ alignItems: "center", gap: 6 }}>
      <Carrot color={color.orange} size={27}/>
      <Text style={[ui.heading, { color: color.orange }]}>Calories</Text>
      <Text style={[ui.body, { textAlign: "center", maxWidth: 260 }, target && left < 0 && { color: color.danger }]}>
        {target ? Math.abs(left).toLocaleString() + (left < 0 ? " kcal over target" : " kcal remaining") :
          "Set a daily target and track calories and macros as you log meals."}
      </Text>
    </Pressable>
    {target && ([["proteinG","Protein"], ["carbsG","Carbs"], ["fatG","Fat"]] as const).map(([key,title]) =>
      <View key={key} style={{ gap: 5 }}>
        <View style={ui.between}><Text style={ui.hint}>{title}</Text><Text style={ui.hint}>{totals[key]} / {target[key]} g</Text></View>
        <Bar amount={totals[key]} target={target[key]} ink={color.orange} />
      </View>)}
    <PillButton secondary label={target ? "Log Food" : "Get Started"} onPress={() => go(target ? "add" : "targets")} />
  </GlassCard>;
}
