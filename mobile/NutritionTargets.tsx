import { useState } from "react";
import { Text, View } from "react-native";
import { cmToInches, inchesToCm, kgToPounds, poundsToKg, type Sex } from "../src/index.ts";
import { useTracker } from "./tracker.tsx";
import { useTheme } from "./ThemeProvider.tsx";
import { latestProfile, multipliers, resolveTargets, type Profile, type Targets } from "./nutrition.ts";
import { Action, Field, numberOf, Sheet, useSubmission } from "./NutritionUI.tsx";
import { Button, Segment } from "./ui.tsx";

const levels = { sedentary: "Sedentary", light: "Light", moderate: "Moderate", active: "Active", very_active: "Very active" };
const show = (n?: number | null) => n == null ? "" : String(Number(n.toFixed(4)));
const optional = (s: string) => s.trim() ? numberOf(s) : null;

export function NutritionTargets({ close }: { close(): void }) {
  const { ui, color } = useTheme();
  const { profile:saved, entries, preferences, nutrition: { targets: original } } = useTracker();
  const imperial = preferences.units === "imperial";
  const latest = latestProfile(entries);
  function inputs(p: Partial<Profile>) {
    return { weight: show(imperial && p.weightKg ? kgToPounds(p.weightKg) : p.weightKg),
      height: show(imperial && p.heightCm ? cmToInches(p.heightCm) : p.heightCm),
      age: show(p.age), fat: show(p.bodyFatPercentage), sex: p.sex };
  }
  const defaults = original.profile ? {heightCm:latest.heightCm,age:latest.age,...original.profile} : latest;
  const personal = saved.heightCm || saved.age || saved.weightKg || saved.sex;
  const [form, setForm] = useState(() => inputs(personal ? {
    weightKg:saved.weightKg ?? defaults.weightKg, heightCm:saved.heightCm ?? defaults.heightCm,
    age:saved.age ?? defaults.age, sex:saved.sex ?? defaults.sex,
    bodyFatPercentage:original.profile?.bodyFatPercentage,
  } : defaults));
  const [auto, setAuto] = useState(!original.customCalorieTarget || !!original.profile);
  const [level, setLevel] = useState(original.activityLevel);
  const [goal, setGoal] = useState(original.nutritionGoal);
  const [kcal, setKcal] = useState(show(original.customCalorieTarget));
  const [p, setP] = useState(show(original.proteinTargetG));
  const [c, setC] = useState(show(original.carbsTargetG));
  const [f, setF] = useState(show(original.fatTargetG));
  const { submit, busy, error, setError } = useSubmission(close);
  const change = (key: "weight" | "age" | "height" | "fat") => (text: string) => setForm({ ...form, [key]: text });
  const kg = numberOf(form.weight), cm = numberOf(form.height), age = numberOf(form.age), bf = optional(form.fat);
  const validProfile = form.sex && kg > 0 && (bf !== null ? bf > 0 && bf < 100 : cm > 0 && Number.isInteger(age) && age > 0 && age <= 120);
  const profile: Profile | null = auto && validProfile && form.sex ? {
    sex: form.sex, weightKg: imperial ? poundsToKg(kg) : kg,
    ...(bf !== null ? { bodyFatPercentage: bf } : { age, heightCm: imperial ? inchesToCm(cm) : cm }),
  } : null;
  const draft: Targets = { activityLevel: level, nutritionGoal: goal, profile,
    customCalorieTarget: optional(kcal), proteinTargetG: optional(p), carbsTargetG: optional(c), fatTargetG: optional(f) };
  const validNumbers = [draft.customCalorieTarget, draft.proteinTargetG, draft.carbsTargetG, draft.fatTargetG]
    .every(n => n === null || (Number.isFinite(n) && n > 0)) &&
    (draft.customCalorieTarget === null || Number.isInteger(draft.customCalorieTarget));
  const target = validNumbers ? resolveTargets(draft) : null;
  const estimate = target?.estimate;
  function save() {
    if (!validNumbers) return setError("Use positive targets and whole calories.");
    if (auto && !profile) return setError("Select sex and enter weight plus either body fat or height and age.");
    if (!target) return setError("Enter a daily calorie target.");
    void submit({ targets: draft });
  }
  return <Sheet title="Daily targets" close={close} busy={busy}>
    <Segment options={[["auto", "Calculator"], ["manual", "Manual"]]} value={auto ? "auto" : "manual"}
      onSelect={v => { setAuto(v === "auto"); setError(""); }} />
    {auto && <>
      {latest.timestamp && <Action label={"Use measurement · " + new Date(latest.timestamp).toLocaleDateString()}
        onPress={() => setForm(inputs({...latest, heightCm:latest.heightCm ?? saved.heightCm ?? undefined, age:latest.age ?? saved.age ?? undefined, weightKg:latest.weightKg ?? saved.weightKg ?? undefined}))} />}
      <Text style={ui.hint}>Use body fat for Katch-McArdle. Leave it blank to use height and age for Mifflin-St Jeor.</Text>
      <Text style={ui.hint}>Sex</Text>
      <Segment options={[["male", "Male"], ["female", "Female"]]} value={form.sex ?? ""}
        onSelect={sex => setForm({ ...form, sex: sex as Sex })} />
      <View style={ui.row}>
        <Field label={imperial ? "Weight (lb)" : "Weight (kg)"} value={form.weight} set={change("weight")} />
        <Field label="Body fat (%)" value={form.fat} set={change("fat")} />
      </View>
      {bf === null && <View style={ui.row}>
        <Field label={imperial ? "Height (in)" : "Height (cm)"} value={form.height} set={change("height")} />
        <Field label="Age (years)" value={form.age} set={change("age")} />
      </View>}
      <Text style={ui.label}>Activity</Text>
      <View style={[ui.row, { flexWrap: "wrap" }]}>
        {(Object.keys(multipliers) as (keyof typeof levels)[]).map(k =>
          <Action key={k} selected={level === k} label={levels[k]} onPress={() => setLevel(k)} />)}
      </View>
      <Segment<Targets["nutritionGoal"]> options={[["cut", "Cut"], ["maintain", "Maintain"], ["bulk", "Bulk"]]}
        value={goal} onSelect={setGoal} />
      {estimate && <View style={{ backgroundColor: color.faint, borderRadius: 14, padding: 12, gap: 4 }}>
        <Text style={ui.label}>{estimate.formula} · {estimate.calorieTarget} kcal</Text>
        <Text style={ui.hint}>BMR {Math.round(estimate.bmr)} · TDEE {Math.round(estimate.tdee)} kcal/day</Text>
        {estimate.clamped && <Text style={ui.hint}>Minimum recommendation applied.</Text>}
      </View>}
    </>}
    <Field label={auto ? "Calorie override (optional)" : "Daily calories"} value={kcal} set={setKcal} hint={show(estimate?.calorieTarget)} />
    <Text style={ui.hint}>Leave grams blank for 30% protein, 40% carbs and 30% fat.</Text>
    <View style={ui.row}>
      <Field label="Protein (g)" value={p} set={setP} hint={show(target?.proteinG)} />
      <Field label="Carbs (g)" value={c} set={setC} hint={show(target?.carbsG)} />
      <Field label="Fat (g)" value={f} set={setF} hint={show(target?.fatG)} />
    </View>
    <Text style={ui.hint}>For adults. These are estimates, not medical advice.</Text>
    {!!error && <Text style={ui.error} accessibilityRole="alert">{error}</Text>}
    <Button label="Save targets" onPress={save} disabled={busy} />
  </Sheet>;
}
