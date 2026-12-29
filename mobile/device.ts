export const defaults = {
  hasCompletedSetup: false,
  hasCompletedTour: false,
  privacyLockEnabled: false,
  dailyCheckInNotificationId: null as string | null,
  dailyHour: 18,
  dailyMinute: 0,
  reminderEnabled: false,
  reminderWeekday: 1,
  reminderHour: 8,
  reminderMinute: 0,
  reminderNotificationId: null as string | null,
};
export type DeviceSettings = typeof defaults;
export function readSettings(raw: string | null): DeviceSettings {
  if (raw === null) return { ...defaults };
  const data = { hasCompletedSetup:false, hasCompletedTour:false, dailyCheckInNotificationId: null, dailyHour: 18, dailyMinute: 0, ...JSON.parse(raw) };
  const valid = (n: number, low: number, high: number) => Number.isInteger(n) && n >= low && n <= high;
  if (typeof data.hasCompletedSetup !== "boolean" || typeof data.hasCompletedTour !== "boolean" ||
      typeof data.privacyLockEnabled !== "boolean" || typeof data.reminderEnabled !== "boolean" ||
      !valid(data.dailyHour, 0, 23) || !valid(data.dailyMinute, 0, 59) ||
      !(data.dailyCheckInNotificationId === null || data.dailyCheckInNotificationId === "forma-daily") ||
      !valid(data.reminderWeekday, 1, 7) || !valid(data.reminderHour, 0, 23) || !valid(data.reminderMinute, 0, 59) ||
      !(data.reminderEnabled ? typeof data.reminderNotificationId === "string" && data.reminderNotificationId.length
        : data.reminderNotificationId === null)) throw new Error("Invalid device settings");
  return data;
}

type Schedule = { weekday: number; hour: number; minute: number };
type Scheduler = {
  permission(): Promise<boolean>;
  schedule(time: Schedule): Promise<string>;
  cancel(id: string): Promise<void>;
};
type Save = (settings: DeviceSettings) => Promise<void>;
export type ReminderChange = Partial<Pick<DeviceSettings, "reminderEnabled" | "reminderWeekday" | "reminderHour" | "reminderMinute">>;

export async function changeReminder(old: DeviceSettings, change: ReminderChange, api: Scheduler, save: Save) {
  const next = { ...old, ...change, reminderNotificationId: null };
  if (next.reminderEnabled && !old.reminderEnabled && !await api.permission()) {
    return "Notifications are off. Allow notifications for Forma in device Settings, then try again.";
  }
  // Record the off state before replacing a schedule so a failed replacement is retryable.
  if (old.reminderNotificationId) {
    await api.cancel(old.reminderNotificationId);
    await save({ ...next, reminderEnabled: false });
    if (!next.reminderEnabled) return;
  }
  if (!next.reminderEnabled) return save(next);
  const id = await api.schedule({
    weekday: next.reminderWeekday, hour: next.reminderHour, minute: next.reminderMinute,
  });
  try {
    await save({ ...next, reminderNotificationId: id });
  } catch (error) {
    await api.cancel(id);
    throw error;
  }
}

export type Phase = "active" | "inactive" | "background";
export function initialLock(enabled: boolean, phase: Phase) {
  return { enabled, phase, locked: enabled, auto: enabled, generation: 0 };
}
type Lock = ReturnType<typeof initialLock>;
export type LockEvent = Phase | "enable" | "disable" | "prompt" | { success: boolean; generation: number };
export function transition(s: Lock, event: LockEvent): Lock {
  if (typeof event === "object") {
    return event.generation === s.generation && event.success && s.phase !== "background"
      ? { ...s, locked: false, auto: false } : s;
  }
  switch (event) {
    case "enable": // The setup prompt already verified the owner.
      return { ...s, enabled: true, locked: s.phase === "background", auto: s.phase === "background" };
    case "disable": return { ...initialLock(false, s.phase), generation: s.generation + 1 };
    case "prompt": return { ...s, auto: false };
    case "background": return { ...s, phase: event, locked: s.enabled, auto: s.enabled, generation: s.generation + 1 };
    default: return { ...s, phase: event };
  }
}
export function covered(s: Lock) {
  return s.enabled && (s.locked || s.phase !== "active");
}

// Share the replacement and rollback policy, keeping daily IDs out of the weekly fields.
export function changeDaily(old: DeviceSettings, patch: Omit<ReminderChange, "reminderWeekday">, api: Scheduler, save: Save) {
  return changeReminder({ ...old, reminderEnabled: !!old.dailyCheckInNotificationId,
    reminderNotificationId: old.dailyCheckInNotificationId, reminderHour: old.dailyHour, reminderMinute: old.dailyMinute },
    patch, api, next => save({ ...old, dailyCheckInNotificationId: next.reminderNotificationId,
      dailyHour: next.reminderHour, dailyMinute: next.reminderMinute }));
}

export function shouldStartSetup(settings: DeviceSettings, profile: {
  heightCm: number | null; weightKg: number | null;
}, hasHistory: boolean) {
  return !settings.hasCompletedSetup && profile.heightCm == null && profile.weightKg == null && !hasHistory;
}
