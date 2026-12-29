import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
}

export const scheduler = {
  async permission() {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("reminders", {
        name: "Forma reminders", importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    if ((await Notifications.getPermissionsAsync()).granted) return true;
    return (await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    })).granted;
  },
  schedule(time: { weekday: number; hour: number; minute: number }) {
    return Notifications.scheduleNotificationAsync({
      identifier: "forma-weekly",
      content: { title: "Forma", body: "Time for your weekly check-in.", sound: "default" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, channelId: "reminders", ...time },
    });
  },
  cancel: Notifications.cancelScheduledNotificationAsync,
};

export const dailyScheduler = {
  ...scheduler,
  schedule({ hour, minute }: { hour: number; minute: number }) {
    return Notifications.scheduleNotificationAsync({
      identifier: "forma-daily",
      content: { title: "Forma", body: "Workout or rest day? Take a moment to check in.", sound: "default" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, channelId: "reminders", hour, minute },
    });
  },
};
