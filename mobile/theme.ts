import { StyleSheet } from "react-native";
import { Ruler, Scale, ScanLine, type LucideIcon } from "./icons.ts";
import { methodRegistry, type Method } from "../src/index.ts";

export const font = {
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semibold: "DMSans_600SemiBold",
  bold: "DMSans_700Bold",
  extra: "DMSans_800ExtraBold",
};

export const methodIds = Object.keys(methodRegistry) as Method[];
const lightMethods: Record<Method, {
  title: string; short: string; detail: string; icon: LucideIcon;
  color: string; ink: string; tint: string;
}> = {
  navy: {
    title: "U.S. Navy", short: "Navy", detail: "Tape measurements", icon: Ruler,
    color: "#0A9A77", ink: "#087057", tint: "#E1F6EC",
  },
  deurenberg: {
    title: "BMI", short: "BMI", detail: "Deurenberg", icon: Scale,
    color: "#7163D7", ink: "#5D50B2", tint: "#EFEDFF",
  },
  jacksonPollock3: {
    title: "Skinfold", short: "Skinfold", detail: "Jackson-Pollock 3-site", icon: ScanLine,
    color: "#E58439", ink: "#A8551C", tint: "#FFF0DF",
  },
};

export const formatPercent = (value: number) => value.toFixed(1) + "%";
export const wideBreakpoint = 820;

export const light = {
  background: "#F1F6F7",
  topGlow: "#C5EDF0", glass: "rgba(255,255,255,0.84)", glassEdge: "rgba(85,149,157,0.22)",
  accentYellow: "#936100", accentOrange: "#AF4909",
  accentGreen: "#00794F", orange: "#AF4909", highlight: "#0A2632", markerText: "#FFFFFF",
  ringTrack: "#BCDADD", cyanEnd: "#11BBA3", nav: "#FBFEFF",
  card: "#FFFFFF",
  textPrimary: "#102A32",
  textSecondary: "#4D666F",
  border: "#D3E2E6",
  faint: "#E6EFF2",
  ice: "#CDE9FF", onIce: "#104B77",
  accent: "#006F83",
  onAccent: "#FFFFFF",
  mint: "#D5F1F5",
  success: "#087057",
  danger: "#B43832",
  chartGrid: "#E6EFF2",
  chartLabel: "#4D666F",
  placeholder: "#647D73",
  invalid: "#FFF7F5",
  overlay: "#102F2966",
  warning: "#FFF3DD",
  warningBorder: "#F1D8A7",
  increase: "#6051AB",
  inactive: "#B9C5BE",
  logo: "#59B590",
  hero: "#D8F1E5",
  heroText: "#29594E",
  heroButton: "#0C5144",
  sky: "#B7E5DE",
  horizon: "#FFF1CC",
  water: "#C3E8D6",
  halo: "#FFF6D9",
  sun: "#FFF8D5",
  birds: "#38675D",
  cloud: "#FFFAE2",
  peak: "#A7CCB9",
  ridge: "#85B9AA",
  hill: "#67A79A",
  valley: "#438E82",
  lake: "#ACDCCA",
  reflection: "#E7F0CC",
  shore: "#4E9D89",
  distant: "#338376",
  forest: "#1C6B60",
  near: "#0D514B",
  marker: "#C95424",
  silhouette: "#CFE9DF",
  outline: "#458578",
  pinch: "#FFF1DD",
  siteLabel: "#953816",
  avatar: "#FFD65C", avatarInk: "#25200B", cameraBackground: "#040709", shutter: "#56EDFF",
  photoText: "#FFFFFF",
  photoOverlay: "#061411C9",
  photoDanger: "#FFBEB7",
  viewer: "#08120F",
  shadow: "0 1px 3px rgba(0,0,0,0.1)",
};
type Palette = typeof light;

export const dark: Palette = {
  background: "#05090D",
  topGlow: "#0B4149", glass: "rgba(26,43,51,0.61)", glassEdge: "rgba(190,235,248,0.13)",
  accentYellow: "#FFD65C", accentOrange: "#FFA05C",
  accentGreen: "#5BF3AC", orange: "#FFA05C", highlight: "#FFFFFF", markerText: "#071014",
  ringTrack: "#24464E", cyanEnd: "#65F9C1", nav: "#122229",
  card: "#112026",
  textPrimary: "#F8FCFF",
  textSecondary: "#A4B9C3",
  border: "#32464F",
  faint: "#20333C",
  ice: "#174569", onIce: "#B8E4FF",
  accent: "#57E6F6",
  onAccent: "#05242B",
  mint: "#133C47",
  success: "#86EBC6",
  danger: "#FF9D96",
  chartGrid: "#2D444E",
  chartLabel: "#B5CAD4",
  placeholder: "#93ACA4",
  invalid: "#452726",
  overlay: "#010A0AC9",
  warning: "#402F1B",
  warningBorder: "#715335",
  increase: "#C0B5FF",
  inactive: "#638079",
  logo: "#3AAA8C",
  hero: "#102F2C",
  heroText: "#C4EADC",
  heroButton: "#86EBC6",
  sky: "#13304B",
  horizon: "#406283",
  water: "#284E63",
  halo: "#B9DFFB",
  sun: "#E1F3FF",
  birds: "#B6DAD9",
  cloud: "#819FBC",
  peak: "#395D72",
  ridge: "#315369",
  hill: "#244958",
  valley: "#1D404A",
  lake: "#40728A",
  reflection: "#97C2CE",
  shore: "#225159",
  distant: "#1B4049",
  forest: "#112F35",
  near: "#081E24",
  marker: "#FFAB6C",
  silhouette: "#244C42",
  outline: "#86C8B7",
  pinch: "#492F20",
  siteLabel: "#FFC194",
  avatar: "#FFD65C", avatarInk: "#25200B", cameraBackground: "#040709", shutter: "#56EDFF",
  photoText: "#FFFFFF",
  photoOverlay: "#061411C9",
  photoDanger: "#FFBEB7",
  viewer: "#040A09",
  shadow: "0 1px 3px rgba(0,0,0,0.35)",
};

const sharedStyles = (color: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  page: { paddingHorizontal: 18, paddingTop: 20, paddingBottom: 116, gap: 14, alignSelf: "center", width: "100%", maxWidth: 610 },
  widePage: { paddingHorizontal: 32, paddingTop: 32, maxWidth: 1030, gap: 24 },
  title: { color: color.textPrimary, fontFamily: font.bold, fontSize: 29, letterSpacing: -1 },
  heading: { color: color.textPrimary, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.5 },
  label: { color: color.textPrimary, fontFamily: font.semibold, fontSize: 15, letterSpacing: -0.2 },
  body: { color: color.textSecondary, fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  hint: { color: color.textSecondary, fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
  error: { color: color.danger, fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: color.card, borderRadius: 22, borderColor: color.border, borderWidth: 1, padding: 18 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  split: { flexDirection: "row", alignItems: "flex-start", gap: 22 },
  block: { gap: 10 },
  pressed: { opacity: 0.65 },
  button: { backgroundColor: color.accent, paddingHorizontal: 19, borderRadius: 32, paddingVertical: 14, minHeight: 49,
    flexDirection: "row", gap: 7, justifyContent: "center", alignItems: "center" },
  buttonText: { color: color.onAccent, fontFamily: font.bold, fontSize: 15, letterSpacing: -0.15 },
  segments: { flexDirection: "row", borderRadius: 36, backgroundColor: color.faint, padding: 4 },
  segment: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 37, borderRadius: 30, paddingHorizontal: 3 },
  segmentActive: { backgroundColor: color.card, boxShadow: color.shadow },
  segmentText: { fontFamily: font.medium, fontSize: 14, color: color.textSecondary },
  pickers: { flexDirection: "row", gap: 7 },
  picker: { flex: 1, borderRadius: 14, borderWidth: 1, borderColor: color.border, alignItems: "center", gap: 7, paddingVertical: 14 },
  pickerName: { fontFamily: font.semibold, fontSize: 13, color: color.textPrimary, textAlign: "center" },
  checked: { borderRadius: 10, padding: 2, position: "absolute", top: 6, right: 6 },
  badge: { flexDirection: "row", gap: 6, alignItems: "center", alignSelf: "flex-start", borderRadius: 30, paddingHorizontal: 10, paddingVertical: 5 },
  dot: { height: 8, width: 8, borderRadius: 5 },
  badgeText: { fontSize: 12, fontFamily: font.bold },
});

const darkMethods: typeof lightMethods = {
  navy: { ...lightMethods.navy, color: "#60DBB8", ink: "#89EACB", tint: "#183F35" },
  deurenberg: { ...lightMethods.deurenberg, color: "#AA98FF", ink: "#CEC4FF", tint: "#302C51" },
  jacksonPollock3: { ...lightMethods.jacksonPollock3, color: "#FFAB6C", ink: "#FFC691", tint: "#48301E" },
};

export const themes = {
  light: { mode: "light", color: light, methods: lightMethods, ui: sharedStyles(light) },
  dark: { mode: "dark", color: dark, methods: darkMethods, ui: sharedStyles(dark) },
} as const;

export type Theme = typeof themes[keyof typeof themes];

// Build both variants once. Switching modes preserves mounted form and chart state.
export function themedStyles<T>(create: (theme: Theme) => T) {
  return { light: create(themes.light), dark: create(themes.dark) };
}
