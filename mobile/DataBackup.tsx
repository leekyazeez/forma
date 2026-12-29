import { useTheme } from "./ThemeProvider.tsx";
import { useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { getDocumentAsync } from "expo-document-picker";
import { exportBackup, exportCSV, parseBackup } from "./backup.ts";
import { discardCache } from "./photoFiles.ts";
import { useTracker } from "./tracker.tsx";

export function DataBackup() {
  const { color, ui } = useTheme();
  const { entries, preferences, restore } = useTracker();
  const [busy, setBusy] = useState(false);
  async function importFile() {
    const result = await getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    const file = new File(result.assets[0].uri);
    let text: string;
    try { text = await file.text(); } finally { discardCache(file.uri); }
    const backup = parseBackup(text);
    const confirmed = await new Promise<boolean>(resolve => Alert.alert("Restore backup?",
      backup.entries.length + " readings in this file. Existing IDs will be skipped. Your goals and settings will be replaced.",
      [{ text: "Cancel", style: "cancel", onPress: () => resolve(false) },
       { text: "Restore", onPress: () => resolve(true) }], { cancelable: false }));
    if (!confirmed) return;
    const { added, skipped } = await restore(text);
    Alert.alert("Backup restored", added + " added · " + skipped + " duplicates skipped");
  }

  async function run(action: "csv" | "json" | "import") {
    setBusy(true);
    try {
      if (action === "import") return await importFile();
      if (!await Sharing.isAvailableAsync()) {
        Alert.alert("Sharing unavailable", "This device doesn’t support the native share sheet.");
        return;
      }
      const csv = action === "csv";
      const file = new File(Paths.cache, "Forma-" + Date.now() + "." + action);
      file.create();
      await file.write(csv ? exportCSV(entries) : exportBackup(entries, preferences));
      await Sharing.shareAsync(file.uri, { mimeType: csv ? "text/csv" : "application/json",
        UTI: csv ? "public.comma-separated-values-text" : "public.json" });
    } catch {
      if (action === "import") Alert.alert("Couldn’t restore backup", "Choose a valid Forma JSON backup and check your device storage.");
      else Alert.alert("Couldn’t export", "Check available storage and try again.");
    } finally { setBusy(false); }
  }
  return <View style={ui.block}>
    <Text style={ui.heading}>Data &amp; Backup</Text>
    <Text style={ui.hint}>CSV and JSON contain measurements only, never photos or photo links. JSON also saves goals and settings. Photos remain on your phone.</Text>
    {Platform.OS === "web" ? <Text style={ui.hint}>Open Forma on iOS or Android to import or share files.</Text> :
      ([["csv", "Export CSV"], ["json", "Export JSON Backup"], ["import", "Import JSON Backup"]] as const).map(([key, label]) =>
        <Pressable key={key} disabled={busy} accessibilityRole="button" onPress={() => run(key)}
          style={[ui.button, { backgroundColor: color.mint }, busy && ui.pressed]}>
          <Text style={[ui.label, { color: color.accent }]}>{label}</Text>
        </Pressable>)}
  </View>;
}
