import { useRef, useState } from "react";
import { Platform, Pressable, Switch, Text, View } from "react-native";
import * as Auth from "expo-local-authentication";
import { useTheme } from "./ThemeProvider.tsx";
import { useTracker } from "./tracker.tsx";
import { dailyScheduler, scheduler } from "./notifications.ts";
import { changeDaily, changeReminder, type ReminderChange } from "./device.ts";

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const privacy = "Privacy Lock (Face ID / Passcode)";
const daily = "Daily Check-In Reminder";
const reminder = "Weekly Reminder";

export function DeviceControls({setup}:{setup?:(busy:boolean)=>void} = {}) {
  const { ui, color } = useTheme();
  const { settings, saveSettings } = useTracker();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [feedback, setFeedback] = useState({ field: "", message: "" });
  if (Platform.OS === "web") return null;

  async function run(field: string, action: () => Promise<void | string>) {
    if (running.current) return;
    running.current = true;
    setBusy(true); setup?.(true);
    setFeedback({ field, message: "" });
    try {
      const message = await action();
      if (message) setFeedback({ field, message });
    } catch {
      setFeedback({ field, message: "Couldn’t update this setting. Please try again." });
    } finally {
      running.current = false;
      setBusy(false); setup?.(false);
    }
  }
  function toggleLock(privacyLockEnabled: boolean) {
    void run(privacy, async () => {
      if (privacyLockEnabled) {
        const [hardware, enrolled] = await Promise.all([Auth.hasHardwareAsync(), Auth.isEnrolledAsync()]);
        if (!hardware || !enrolled) return "Biometrics are unavailable or not set up. Set up Face ID or a fingerprint and a passcode in device Settings first.";
        const result = await Auth.authenticateAsync({ promptMessage: "Enable privacy lock", disableDeviceFallback: false });
        if (!result.success) return "Verification didn’t finish. Privacy Lock is still off.";
      }
      await saveSettings({ ...settings, privacyLockEnabled });
    });
  }
  function update(patch: ReminderChange) {
    void run(reminder, () => changeReminder(settings, patch, scheduler, saveSettings));
  }
  function dailyUpdate(patch: Omit<ReminderChange, "reminderWeekday">) {
    void run(daily, () => changeDaily(settings, patch, dailyScheduler, saveSettings));
  }
  function toggle(label: string, value: boolean, onValueChange: (on: boolean) => void) {
    return <View style={ui.block}>
      <View style={ui.between}>
        <Text style={[ui.label, { flex: 1 }]}>{label}</Text>
        <Switch accessibilityLabel={label} disabled={busy} value={value} onValueChange={onValueChange}
          trackColor={{ true: color.accent, false: color.border }} />
      </View>
      {feedback.field === label && !!feedback.message && <Text accessibilityRole="alert" style={ui.error}>{feedback.message}</Text>}
    </View>;
  }
  function stepper(label: string, value: number, limit: number, change: (n: number) => void) {
    function step(direction: number) {
      return <Pressable accessibilityRole="button" disabled={busy}
        accessibilityLabel={(direction > 0 ? "Increase " : "Decrease ") + label}
        onPress={() => change((value + direction + limit) % limit)}
        style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: color.mint, borderRadius: 12 }}>
        <Text style={[ui.label, { color: color.accent, fontSize: 20 }]}>{direction > 0 ? "+" : "−"}</Text>
      </Pressable>;
    }
    return <View style={[ui.row, { gap: 4 }]}>
      {step(-1)}<Text style={[ui.label, { fontVariant: ["tabular-nums"] }]}>{String(value).padStart(2, "0")}</Text>{step(1)}
    </View>;
  }
  return <>
    {toggle(privacy, settings.privacyLockEnabled, toggleLock)}
    <View style={[ui.card, ui.block, { padding: 12 }]}>
      {toggle(reminder, settings.reminderEnabled, reminderEnabled => update({ reminderEnabled }))}
      <View style={[ui.row, { flexWrap: "wrap", gap: 5 }]}>
        {days.map((day, i) => {
          const checked = settings.reminderWeekday === i + 1;
          return <Pressable key={day} disabled={busy || checked} accessibilityRole="radio" accessibilityState={{ checked }}
            onPress={() => update({ reminderWeekday: i + 1 })}
            style={{ flexGrow: 1, minWidth: 40, paddingVertical: 11, borderRadius: 14, alignItems: "center",
              backgroundColor: checked ? color.accent : color.faint }}>
            <Text style={[ui.label, { fontSize: 13, color: checked ? color.onAccent : color.textPrimary }]}>{day}</Text>
          </Pressable>;
        })}
      </View>
      <Text style={ui.hint}>Local time (24-hour)</Text>
      <View style={[ui.row, { justifyContent: "center", flexWrap: "wrap", gap: 4 }]}>
        {stepper("hour", settings.reminderHour, 24, reminderHour => update({ reminderHour }))}
        <Text style={ui.heading}>:</Text>
        {stepper("minute", settings.reminderMinute, 60, reminderMinute => update({ reminderMinute }))}
      </View>
    </View>
    {!setup && <View style={[ui.card, ui.block, { padding: 12 }]}>
      {toggle(daily, !!settings.dailyCheckInNotificationId, reminderEnabled => dailyUpdate({ reminderEnabled }))}
      <Text style={ui.hint}>Local time (24-hour)</Text>
      <View style={[ui.row, { justifyContent: "center", flexWrap: "wrap", gap: 4 }]}>
        {stepper("hour", settings.dailyHour, 24, reminderHour => dailyUpdate({ reminderHour }))}
        <Text style={ui.heading}>:</Text>
        {stepper("minute", settings.dailyMinute, 60, reminderMinute => dailyUpdate({ reminderMinute }))}
      </View>
    </View>}
  </>;
}
