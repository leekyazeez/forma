import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

export async function haptic(kind: "Light" | "Medium" | "Heavy" | "Success" | "Warning" = "Light") {
  if (Platform.OS === "web") return;
  try {
    if (kind === "Success" || kind === "Warning") await Haptics.notificationAsync(Haptics.NotificationFeedbackType[kind]);
    else await Haptics.impactAsync(Haptics.ImpactFeedbackStyle[kind]);
  } catch { /* Hardware feedback is optional. */ }
}
