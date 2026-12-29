import { useTheme } from "./ThemeProvider.tsx";
import { Text } from "react-native";
import { entryMetrics, kgToPounds, type MeasurementEntry } from "../src/index.ts";
import { useTracker } from "./tracker.tsx";

export function Composition({ entry }: { entry: MeasurementEntry }) {
  const { color, ui } = useTheme();
  const { preferences: { units } } = useTracker();
  const { fatMassKg, leanMassKg } = entryMetrics(entry);
  if (fatMassKg === undefined || leanMassKg === undefined) return null;
  const mass = (kg: number) => units === "metric" ? kg.toFixed(1) + " kg" : kgToPounds(kg).toFixed(1) + " lb";
  return <Text style={[ui.hint, { color: color.accent }]}>Fat mass {mass(fatMassKg)}  ·  Lean mass {mass(leanMassKg)}</Text>;
}
