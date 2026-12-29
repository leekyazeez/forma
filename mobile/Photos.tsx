import { TimerCameraModal } from "./TimerCameraModal.tsx";
import { PrivateModal as Modal } from "./PrivacyLockGate.tsx";
import { Segment } from "./ui.tsx";
import { PhotoCompareSlider } from "./PhotoCompareSlider.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { useState } from "react";
import { Alert, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Picker from "expo-image-picker";
import { slots, type Photos, type Slot } from "../src/photos.ts";
import type { MeasurementEntry } from "../src/index.ts";
import { discardDraft, photoURI } from "./photoFiles.ts";
import { useTracker } from "./tracker.tsx";
import { themedStyles } from "./theme.ts";

const labels = { front: "Front", side: "Side" };

function Thumb({ uri, label, large, remove }: {
  uri: string; label: string; large?: boolean; remove?: () => Promise<void>;
}) {
  const { color, ui, mode } = useTheme();
  const styles = sheets[mode];
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  function confirm() {
    Alert.alert("Remove photo?", "This permanently deletes the private copy from Forma.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        setBusy(true);
        try { await remove?.(); setOpen(false); }
        catch { Alert.alert("Couldn’t remove photo", "Please try again."); }
        finally { setBusy(false); }
      } },
    ]);
  }
  return <Pressable accessibilityRole="button" accessibilityLabel={"View " + label + " photo"}
    style={large ? styles.column : styles.small} onPress={() => setOpen(true)}>
    {failed ? <Text style={ui.hint}>Unavailable</Text> :
      <Image resizeMode={large ? "contain" : "cover"} source={{ uri }} onError={() => setFailed(true)}
        style={[styles.image, large && styles.large]} />}
    <Text style={ui.hint}>{label}</Text>
    <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={styles.viewer}>
        <Image source={{ uri }} resizeMode="contain" accessibilityLabel={label} style={{ flex: 1 }} />
        <View style={ui.between}>
          <Pressable disabled={busy} accessibilityRole="button" style={styles.control} onPress={() => setOpen(false)}>
            <Text style={[ui.buttonText, { color: color.photoText }]}>Close</Text>
          </Pressable>
          {remove && <Pressable disabled={busy} accessibilityRole="button" style={styles.control} onPress={confirm}>
            <Text style={[ui.buttonText, { color: color.photoDanger }]}>Remove photo</Text>
          </Pressable>}
        </View>
      </View>
    </Modal>
  </Pressable>;
}

export function AttachPhotos({ drafts, change, pending, setPending }: {
  drafts: Photos; change(value: Photos): void; pending: boolean; setPending(value: boolean): void;
}) {
  const { color, ui, mode } = useTheme();
  const styles = sheets[mode];
  const [camera,setCamera] = useState<Slot>();
  if (Platform.OS === "web") return <Text style={ui.hint}>Private photo attachments are available in the phone app.</Text>;
  function choose(slot: Slot) {
    Alert.alert(labels[slot] + " Photo","Choose a photo source.",[
      {text:"Take Photo",onPress:() => setCamera(slot)},
      {text:"Choose from Library",onPress:() => void pick(slot)},
      {text:"Cancel",style:"cancel"},
    ]);
  }
  async function pick(slot: Slot) {
    setPending(true);
    try {
      // The system photo picker grants access only to selected items.
      const options: Picker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9 };
      const result = await Picker.launchImageLibraryAsync(options);
      if (!result.canceled && result.assets[0]) change({ ...drafts, [slot]: result.assets[0].uri });
    } catch {
      Alert.alert("Photo unavailable", "Check camera or photo access in Settings, try another photo, or save without one.");
    } finally { setPending(false); }
  }
  return <View style={[ui.card, ui.block]}>
    <View style={ui.between}><Text style={ui.heading}>Attach Photos</Text><Text style={ui.hint}>Optional</Text></View>
    <View style={ui.row}>{slots.map(slot => {
      const uri = drafts[slot];
      return <View key={slot} style={[styles.column, styles.slot]}>
        {uri ? <>
          <Thumb label={labels[slot]} uri={uri} />
          <Pressable style={styles.control} disabled={pending} accessibilityRole="button" onPress={() => {
            discardDraft(uri);
            const next = { ...drafts };
            delete next[slot];
            change(next);
          }}><Text style={ui.error}>Remove</Text></Pressable>
        </> : <Pressable accessibilityRole="button" accessibilityLabel={"Add " + labels[slot] + " Photo"}
          style={[styles.control,{minHeight:82,alignItems:"center",justifyContent:"center",gap:6}]} disabled={pending} onPress={() => choose(slot)}>
          <Text style={ui.label}>{labels[slot]} Photo</Text>
          <Text style={[ui.label,{color:color.accent}]}>＋ Add</Text>
        </Pressable>}
      </View>;
    })}</View>
    {camera && <TimerCameraModal slot={camera} close={() => setCamera(undefined)}
      attach={uri => {change({...drafts,[camera]:uri});setCamera(undefined);}}/>}
    <Text style={ui.hint}>Photos stay on your phone and are never uploaded.</Text>
  </View>;
}

export function HistoryPhotos({ entry }: { entry: MeasurementEntry }) {
  const { ui } = useTheme();
  const { removePhoto } = useTracker();
  const photos = entry.rawInputs.photos;
  if (!photos || Platform.OS === "web") return null;
  return <View style={ui.row}>{slots.map(slot => photos[slot] &&
    <Thumb key={photos[slot]} label={labels[slot]} uri={photoURI(photos[slot])}
      remove={() => removePhoto(entry.id, slot)} />)}</View>;
}

export function ComparePhotos({ a, b, onDraggingChange }: {
  a: MeasurementEntry; b: MeasurementEntry; onDraggingChange(active: boolean): void;
}) {
  const { ui } = useTheme();
  const [view, setView] = useState<"pair" | "slider">("pair");
  if (Platform.OS === "web") return null;
  const matches = slots.flatMap(slot => {
    const left = a.rawInputs.photos?.[slot], right = b.rawInputs.photos?.[slot];
    return left && right ? [{ slot, left: photoURI(left), right: photoURI(right) }] : [];
  });
  if (!matches.length) return null;
  return <View style={[ui.card, ui.block]}>
    <Text style={ui.heading}>Progress photos</Text>
    <Segment<"pair" | "slider"> value={view} onSelect={setView} options={[["pair", "Side-by-Side"], ["slider", "Slider"]]} />
    {matches.map(({ slot, left, right }) =>
      <View key={slot + left + right} style={ui.block}>
        <Text style={ui.label}>{labels[slot]}</Text>
        {view === "slider" ? <PhotoCompareSlider label={labels[slot]} onDraggingChange={onDraggingChange}
          before={{ uri: left, timestamp: a.timestamp }} after={{ uri: right, timestamp: b.timestamp }} />
          : <View style={ui.row}>
              <Thumb large label="Entry A" uri={left} />
              <Thumb large label="Entry B" uri={right} />
            </View>}
      </View>)}
  </View>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  column: { flex: 1, alignItems: "center", gap: 4 },
  small: { width: 80, alignItems: "center", gap: 3 },
  image: { width: "100%", height: 84, borderRadius: 12, backgroundColor: color.faint },
  large: { height: undefined, aspectRatio: 0.7 },
  control: { padding: 12, minHeight: 44 },
  slot: { backgroundColor: color.background, paddingVertical: 10, borderRadius: 16, alignSelf: "stretch" },
  viewer: { flex: 1, backgroundColor: color.viewer, paddingHorizontal: 15, paddingVertical: 56 },
}));
