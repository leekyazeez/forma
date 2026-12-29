import { useState, useEffect } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "expo-router";
import { localDay } from "./trends.ts";

export function useToday() {
  const focused = useIsFocused();
  const [today, setToday] = useState(() => localDay(new Date()));
  useEffect(() => {
    if (!focused) return;
    const refresh = () => setToday(localDay(new Date()));
    refresh();
    const subscription = AppState.addEventListener("change", refresh);
    const interval = setInterval(refresh, 60_000);
    return () => { clearInterval(interval); subscription.remove(); };
  }, [focused]);
  return today;
}

