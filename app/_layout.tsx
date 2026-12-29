import { GuideProvider } from "../mobile/Onboarding.tsx";
import { RewardsProvider } from "../mobile/Rewards.tsx";
import { PressableScale, Pulse } from "../mobile/Motion.tsx";
import { PrivacyLockGate } from "../mobile/PrivacyLockGate.tsx";
import { useTheme, ThemeRoot } from "../mobile/ThemeProvider.tsx";
import { Tabs } from "expo-router/js-tabs";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { DMSans_800ExtraBold } from "@expo-google-fonts/dm-sans/800ExtraBold";
import { ChartNoAxesCombined, History, LayoutDashboard, Plus, Utensils } from "../mobile/icons.ts";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TrackerProvider, useTracker } from "../mobile/tracker.tsx";
import { font, themedStyles } from "../mobile/theme.ts";

export default function RootLayout() {
  return <TrackerProvider><ThemeProvider><PrivacyLockGate><RewardsProvider><GuideProvider><Navigation /></GuideProvider></RewardsProvider></PrivacyLockGate></ThemeProvider></TrackerProvider>;
}

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { preferences } = useTracker();
  return <ThemeRoot preference={preferences.appearance ?? "system"}>{children}</ThemeRoot>;
}

function Navigation() {
  const { color, mode } = useTheme();
  const styles = sheets[mode];
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [loaded, error] = useFonts({
    DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold,
  });
  if (!loaded && !error) return null;
  return <>
    <StatusBar style={mode === "dark" ? "light" : "dark"} />
    <Tabs screenOptions={{
      tabBarButton: ({children,style,onPress,onLongPress,"aria-label":label,"aria-selected":selected,testID}) =>
        <PressableScale accessibilityRole="tab" accessibilityLabel={label} aria-selected={selected}
          testID={testID} style={style} onPress={onPress} onLongPress={onLongPress}>
          {selected && <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Pulse active><View style={{height:52,borderRadius:26,backgroundColor:color.accent,opacity:0.1}}/></Pulse>
          </View>}
          {children}
        </PressableScale>,
      headerStyle: { backgroundColor: color.card }, headerTintColor: color.textPrimary,
      headerShown: false,
      headerTransparent: false,
      tabBarHideOnKeyboard: true,
      tabBarLabelPosition: "below-icon",
      tabBarActiveTintColor: color.accent,
      tabBarInactiveTintColor: color.textSecondary,
      tabBarLabelStyle: styles.label,
      tabBarStyle: [styles.bar, { height: 66, bottom: Math.max(12, bottom), left: Math.max(10, (width - 620) / 2), right: Math.max(10, (width - 620) / 2) }],
      sceneStyle: { backgroundColor: color.background },
    }}>
      <Tabs.Screen name="index" options={{ title: "Home",
        tabBarIcon: ({ color, focused }) => <LayoutDashboard size={23} color={color} strokeWidth={focused ? 2.5 : 1.8} />,
      }} />
      <Tabs.Screen name="insights" options={{ title: "Insights",
        tabBarIcon: ({ color }) => <ChartNoAxesCombined color={color} size={23} />,
      }} />
      <Tabs.Screen name="log" options={{ title: "Log",
        tabBarIcon: () => <View style={styles.add}><Plus color={color.onAccent} size={24} /></View>,
      }} />
      <Tabs.Screen name="nutrition" options={{ title: "Nutrition",
        tabBarIcon: ({ color }) => <Utensils size={22} color={color} />,
      }} />
      <Tabs.Screen name="history" options={{ title: "History",
        tabBarIcon: ({ color, focused }) => <History color={color} size={24} strokeWidth={focused ? 2.5 : 1.8} />,
      }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
      <Tabs.Screen name="compare" options={{ href: null }} />
    </Tabs>
  </>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  bar: { position: "absolute", backgroundColor: color.nav, borderWidth: 1, borderColor: color.glassEdge, borderTopColor: color.glassEdge, borderRadius: 34, paddingTop: 6, paddingBottom: 6, paddingHorizontal: 5, boxShadow: color.shadow },
  label: { fontFamily: font.semibold, fontSize: 11, lineHeight: 17 },
  add: { width: 44, height: 33, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: color.accent },
}));
