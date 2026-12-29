import { ReplayRows } from "../mobile/Onboarding.tsx";
import { ProfileCard } from "../mobile/ProfileCard.tsx";
import { GlassCard } from "../mobile/ui.tsx";
import { DeviceControls } from "../mobile/DeviceControls.tsx";
import { PrivateModal as Modal } from "../mobile/PrivacyLockGate.tsx";
import { useTheme } from "../mobile/ThemeProvider.tsx";
import { HistoryPhotos } from "../mobile/Photos.tsx";
import { DataBackup } from "../mobile/DataBackup.tsx";
import { Composition } from "../mobile/Composition.tsx";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { History as Clock, Plus, SlidersHorizontal, Trash2 } from "../mobile/icons.ts";
import type { MeasurementEntry } from "../src/index.ts";
import { summarizeInputs } from "../mobile/measurements.ts";
import type { Preferences } from "../mobile/storage.ts";
import { font, formatPercent, wideBreakpoint, themedStyles } from "../mobile/theme.ts";
import { useTracker } from "../mobile/tracker.tsx";
import { PillButton, MethodBadge, MethodPicker, ScreenContainer, SegmentedPill, unitOptions } from "../mobile/ui.tsx";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
});

export default function History() {
  const { color, ui, methods, mode } = useTheme();
  const styles = sheets[mode];
  const { entries, preferences, updatePreferences, remove } = useTracker();
  const router = useRouter();
  const wide = useWindowDimensions().width >= wideBreakpoint;
  const [target, setTarget] = useState<MeasurementEntry>();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState("");
  const [count, setCount] = useState(20);

  async function perform(action: () => Promise<void>, message: string) {
    setPending(true);
    setFailure("");
    try {
      await action();
    } catch {
      setFailure(message);
    } finally {
      setPending(false);
    }
  }

  function change(patch: Partial<Preferences>) {
    void perform(() => updatePreferences(patch), "Couldn’t save settings. Please try again.");
  }

  function cancel() {
    if (!pending) {
      setFailure("");
      setTarget(undefined);
    }
  }

  function confirm() {
    if (!target) return;
    void perform(async () => {
      await remove(target.id);
      setTarget(undefined);
    }, "Couldn’t delete this entry. Please try again.");
  }

  return <ScreenContainer>
    <Text style={ui.title} accessibilityRole="header">History</Text>
    <ProfileCard/>
    <ReplayRows/>
    <View style={[styles.content, wide && ui.split]}>
      <GlassCard style={[styles.settings, wide && { flex: 1 }]}>
        <View style={ui.row}>
          <SlidersHorizontal size={18} color={color.accent} />
          <Text style={ui.heading}>Settings</Text>
        </View>
        <View style={ui.block}>
          <Text style={ui.label}>Appearance</Text>
          <SegmentedPill value={preferences.appearance ?? "system"} disabled={pending}
            options={[["system", "System"], ["light", "Light"], ["dark", "Dark"]] as const}
            onSelect={appearance => change({ appearance })} />
        </View>
        <View style={ui.block}>
          <Text style={ui.label}>Display units</Text>
          <SegmentedPill value={preferences.units} options={unitOptions} disabled={pending} onSelect={units => change({ units })} />
        </View>
        <View style={ui.block}>
          <Text style={ui.label}>Primary method</Text>
          <MethodPicker value={preferences.primaryMethod} disabled={pending} onSelect={primaryMethod => change({ primaryMethod })} />
          <Text style={ui.hint}>Your dashboard shows the latest estimate for this method.</Text>
        </View>
        <DeviceControls />
        <DataBackup />
        {!target && !!failure && <Text style={ui.error} accessibilityRole="alert">{failure}</Text>}
      </GlassCard>

      <View style={[styles.history, wide && { flex: 1.4 }]}>
        <View style={ui.between}>
          <Text style={ui.heading}>Saved entries</Text>
          <Text style={ui.hint}>{entries.length} {entries.length === 1 ? "reading" : "readings"}</Text>
        </View>
        {entries.length === 0
          ? <GlassCard style={[styles.empty]}>
              <Clock color={color.accent} size={31} strokeWidth={1.6} />
              <Text style={ui.label}>No measurements yet</Text>
              <PillButton label="Log measurement" icon={Plus} onPress={() => router.navigate("/log")} />
            </GlassCard>
          : entries.slice(0, count).map(entry => {
            const date = dateFormat.format(new Date(entry.timestamp));
            return <GlassCard key={entry.id} style={[styles.entry]}>
              <View style={ui.between}>
                <View style={styles.details}>
                  <MethodBadge method={entry.method} />
                  <Text style={ui.hint}>{date}</Text>
                </View>
                <View style={ui.row}>
                  <Text style={styles.percent}>{formatPercent(entry.bodyFatPercentage)}</Text>
                  <Pressable accessibilityRole="button" disabled={pending}
                    accessibilityLabel={"Delete " + methods[entry.method].title + " entry from " + date}
                    onPress={() => { setFailure(""); setTarget(entry); }}
                    style={({ pressed }) => [styles.delete, pressed && ui.pressed]}>
                    <Trash2 size={18} color={color.danger} />
                  </Pressable>
                </View>
              </View>
              <Text style={ui.hint}>{summarizeInputs(entry, preferences.units)}</Text>
              <Composition entry={entry} />
              <HistoryPhotos entry={entry} />
              {entry.rawInputs.checklist && <Text style={[ui.hint, { alignSelf: "flex-start", backgroundColor: color.mint,
                paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, color: color.accent }]}>
                {Object.values(entry.rawInputs.checklist).filter(Boolean).length}/3 consistent
              </Text>}
            </GlassCard>;
          })}
        {entries.length > count && <PillButton label="Show more" onPress={() => setCount(n => n + 20)} />}
      </View>
    </View>

    <Modal transparent visible={!!target} animationType="fade" onRequestClose={cancel}>
      <View style={styles.scrim}>
        <View style={[ui.card, styles.dialog]} accessibilityViewIsModal>
          <Text style={ui.heading}>Delete measurement?</Text>
          {target && <Text style={ui.body}>
            {methods[target.method].title} · {formatPercent(target.bodyFatPercentage)} · {dateFormat.format(new Date(target.timestamp))}
          </Text>}
          <Text style={ui.body}>This permanently removes the entry and its private photos from Forma.</Text>
          {!!failure && <Text style={ui.error} accessibilityRole="alert">{failure}</Text>}
          <View style={ui.row}>
            <Pressable accessibilityRole="button" onPress={cancel} disabled={pending} style={styles.cancel}>
              <Text style={ui.label}>Cancel</Text>
            </Pressable>
            <View style={{ flex: 1 }}><PillButton label="Delete" disabled={pending} onPress={confirm} danger /></View>
          </View>
        </View>
      </View>
    </Modal>
  </ScreenContainer>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  content: { gap: 22 },
  settings: { gap: 18 },
  history: { gap: 12 },
  entry: { gap: 10, padding: 16, borderRadius: 18 },
  details: { flex: 1, gap: 5 },
  percent: { fontFamily: font.bold, fontSize: 22, letterSpacing: -0.8, color: color.textPrimary },
  delete: { minWidth: 42, minHeight: 44, alignItems: "center", justifyContent: "center" },
  empty: { gap: 15, alignItems: "center", paddingVertical: 26 },
  scrim: { flex: 1, backgroundColor: color.overlay, padding: 24, justifyContent: "center", alignItems: "center" },
  dialog: { width: "100%", maxWidth: 380, padding: 22, gap: 15 },
  cancel: { flex: 1, minHeight: 49, borderRadius: 16, backgroundColor: color.faint, alignItems: "center", justifyContent: "center" },
}));
