import { createContext, useContext, useEffect, type ReactNode } from "react";
import { Platform, useColorScheme } from "react-native";
import * as SystemUI from "expo-system-ui";
import { themes, type Theme } from "./theme.ts";
import type { AppearancePreference } from "./preferences.ts";

const Context = createContext<Theme | null>(null);

export function ThemeRoot({ preference, children }: { preference: AppearancePreference; children: ReactNode }) {
  const system = useColorScheme();
  const mode = preference === "system" ? system === "dark" ? "dark" : "light" : preference;
  const theme = themes[mode];
  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.style.colorScheme = mode;
      document.body.style.backgroundColor = theme.color.background;
    } else {
      void SystemUI.setBackgroundColorAsync(theme.color.background);
    }
  }, [mode, theme]);
  return <Context.Provider value={theme}>{children}</Context.Provider>;
}

export function useTheme() {
  const theme = useContext(Context);
  const system = useColorScheme();
  // SQLite startup and recovery are visible before preferences are available.
  return theme ?? (system === "dark" ? themes.dark : themes.light);
}
