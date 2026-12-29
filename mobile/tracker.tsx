import { finishDrafts, rollbackPhotos } from "./photoFiles.ts";
import { openProfile, type UserProfile } from "./profile.ts";
import { earnedAwards, type Unlocks } from "./awardsConfig.ts";
import { openAwards } from "./awardStore.ts";
import { openNutrition, type Nutrition, type NutritionChange } from "./nutritionStore.ts";
import { openFitness } from "./fitnessStore.ts";
import { localDay } from "./trends.ts";
import type { Fitness, Change } from "./streaks.ts";
import { readSettings, type DeviceSettings } from "./device.ts";
import { useTheme } from "./ThemeProvider.tsx";
import { useEffect, useState, createContext, useContext, type ReactNode } from "react";
import { Alert, ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { openDatabaseAsync } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { cleanOrphans, deletePhotos, persistPhotos } from "./photoFiles.ts";
import type { Photos, Slot } from "../src/photos.ts";
import { methodRegistry, type MeasurementEntry, type MeasurementInput } from "../src/index.ts";
import { createTracker, type Preferences, type Tracker } from "./storage.ts";
import { font, themedStyles } from "./theme.ts";
import { Button } from "./ui.tsx";

type Rewards = { store: Awaited<ReturnType<typeof openAwards>>; initial: Unlocks };
type State = {
  profile: UserProfile;
  updateProfile(patch: Partial<UserProfile>): Promise<void>;
  rewards: Rewards;
  nutrition: Nutrition;
  updateNutrition(change: NutritionChange): Promise<void>;
  fitness: Fitness;
  updateFitness(change: Change): Promise<void>;
  settings: DeviceSettings;
  saveSettings(value: DeviceSettings): Promise<void>;
  entries: MeasurementEntry[];
  preferences: Preferences;
  restore(text: string): Promise<{ added: number; skipped: number }>;
  removePhoto(id: string, slot: Slot): Promise<void>;
  save(input: MeasurementInput, drafts?: Photos): Promise<void>;
  remove(id: string): Promise<void>;
  updatePreferences(patch: Partial<Preferences>): Promise<void>;
};
const Context = createContext<State | null>(null);

export function useTracker() {
  const context = useContext(Context);
  if (!context) throw new Error("Missing TrackerProvider");
  return context;
}

async function openTracker() {
  const db = await openDatabaseAsync("forma.db");
  const tracker = await createTracker(db);
  const profiles = await openProfile(db);
  const entries = await tracker.list();
  const preferences = await tracker.getPreferences();
  cleanOrphans(entries);
  const store = await openFitness(await openDatabaseAsync("workouts.db"));
  const kitchen = await openNutrition(await openDatabaseAsync("nutrition.db"));
  const badges = await openAwards(await openDatabaseAsync("awards.db"));
  const history = { fitness: store.initial, entries, nutrition: kitchen.initial };
  const initial = await badges.unlock(earnedAwards(history, localDay(new Date())));
  return { profiles, profile:profiles.initial, rewards: { store: badges, initial: initial.dates }, kitchen, nutrition: kitchen.initial, store, fitness: store.initial, tracker, entries, preferences, settings: readSettings(await tracker.device.read()) };
}

type Data = { profiles: Awaited<ReturnType<typeof openProfile>>; profile:UserProfile; rewards: Rewards; kitchen: Awaited<ReturnType<typeof openNutrition>>; nutrition: Nutrition; store: Awaited<ReturnType<typeof openFitness>>; fitness: Fitness; settings: DeviceSettings; tracker: Tracker; entries: MeasurementEntry[]; preferences: Preferences };

export function TrackerProvider({ children }: { children: ReactNode }) {
  const { color, mode } = useTheme();
  const styles = sheets[mode];
  const [data, setData] = useState<Data>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    openTracker().then(result => {
      if (active) setData(result);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [attempt]);

  if (!data) {
    return <View style={styles.feedback}>
      {failed ? <>
        <Text style={styles.message}>Couldn’t open your measurements. Your saved data has been left in place.</Text>
        <Button label="Try again" onPress={() => { setFailed(false); setAttempt(n => n + 1); }} />
      </> : <ActivityIndicator color={color.accent} accessibilityLabel="Opening measurements" />}
    </View>;
  }

  const { tracker, entries, preferences } = data;
  function cleanup(photos?: Photos) {
    if (!deletePhotos(photos)) Alert.alert("Photo cleanup incomplete", "Forma will retry when you reopen the app.");
  }
  const value: State = {
    profile: data.profile,
    async updateProfile(patch) {
      const profile = await data.profiles.update(patch);
      setData(current => current && {...current,profile});
    },
    rewards: data.rewards,
    nutrition: data.nutrition,
    async updateNutrition(change) {
      const nutrition = await data.kitchen.update(change);
      setData(current => current && { ...current, nutrition });
    },
    fitness: data.fitness,
    async updateFitness(change) {
      const fitness = await data.store.update(change, localDay(new Date()));
      setData(current => current && { ...current, fitness });
    },
    settings: data.settings,
    async saveSettings(settings) {
      await tracker.device.write(JSON.stringify(settings));
      setData(current => current && { ...current, settings });
    },
    entries, preferences,
    async restore(text) {
      const result = await tracker.restore(text);
      const entries = await tracker.list();
      const preferences = await tracker.getPreferences();
      setData(current => current && { ...current, entries, preferences });
      return result;
    },
    async save(input, drafts) {
      const photos = drafts && Object.keys(drafts).length ? await persistPhotos(drafts) : undefined;
      try {
        const reading = photos ? methodRegistry[input.method].parse({ ...input.rawInputs, photos }) : input;
        const entry = await tracker.save({ ...reading, id: randomUUID(), timestamp: new Date().toISOString() });
        if (drafts) finishDrafts(drafts);
        setData(current => current && { ...current, entries: [entry, ...current.entries] });
      } catch (error) {
        if (photos) rollbackPhotos(photos);
        throw error;
      }
    },
    async removePhoto(id, slot) {
      const name = entries.find(e => e.id === id)?.rawInputs.photos?.[slot];
      const updated = await tracker.removePhoto(id, slot);
      setData(current => current && { ...current, entries: current.entries.map(e => e.id === id ? updated : e) });
      if (name) cleanup({ [slot]: name });
    },
    async remove(id) {
      await tracker.remove(id);
      cleanup(entries.find(e => e.id === id)?.rawInputs.photos);
      setData(current => current && { ...current, entries: current.entries.filter(entry => entry.id !== id) });
    },
    async updatePreferences(patch) {
      const next = { ...preferences, ...patch };
      await tracker.setPreferences(next);
      setData(current => current && { ...current, preferences: next });
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

const sheets = themedStyles(({ color }) => StyleSheet.create({
  feedback: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: color.background, padding: 32, gap: 20 },
  message: { fontFamily: font.medium, fontSize: 16, color: color.textPrimary, textAlign: "center" },
}));
