import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { randomUUID } from "expo-crypto";
import { useTheme } from "./ThemeProvider.tsx";
import { useTracker } from "./tracker.tsx";
import { meals, scaleNutrition, type Food, type Meal, type Portion } from "./nutrition.ts";
import { Action, Field, numberOf, Sheet, useSubmission } from "./NutritionUI.tsx";
import { Button, Segment } from "./ui.tsx";

const mealOptions = Object.entries(meals) as [Meal, string][];
const blank = { name: "", label: "", kcal: "", protein: "", carbs: "", fat: "" };
const optional = (s: string) => s.trim() ? numberOf(s) : null;
type Choice = { portion: Portion; saved?: Food };
export function macros(values: Pick<Portion, "proteinG" | "carbsG" | "fatG">) {
  return [values.proteinG, values.carbsG, values.fatG].map((v, i) =>
    v == null ? "" : v + "g " + ["protein", "carbs", "fat"][i]).filter(Boolean).join(" · ");
}

export function AddFood({ date, close, initialMeal }: { date: string; close(): void; initialMeal: Meal }) {
  const { ui, color } = useTheme();
  const { nutrition: { foods, logs } } = useTracker();
  const { submit, busy, error, setError } = useSubmission(close);
  const [meal, setMeal] = useState(initialMeal);
  const [tab, setTab] = useState<"add" | "list">("add");
  const [query, search] = useState("");
  const [choice, choose] = useState<Choice>();
  const [editing, edit] = useState<Food>();
  const [removing, remove] = useState(false);
  const [form, setForm] = useState(blank);
  const [favorite, mark] = useState(false);
  const [size, setSize] = useState("1");
  const servings = numberOf(size);
  const field = (key: keyof typeof blank) => (value: string) => setForm({ ...form, [key]: value });
  const portion: Portion = choice?.portion ?? { name: form.name.trim(), servingLabel: form.label.trim() || "1 serving",
    caloriesPerServing: numberOf(form.kcal), proteinG: optional(form.protein), carbsG: optional(form.carbs), fatG: optional(form.fat) };
  const valid = [portion.caloriesPerServing, portion.proteinG, portion.carbsG, portion.fatG].every(v => v === null || Number.isFinite(v));
  const totals = valid && servings > 0 ? scaleNutrition(portion, servings) : null;

  function selectTab(value: "add" | "list") {
    if (value === tab && !choice && !editing) return;
    setTab(value); choose(undefined); edit(undefined); remove(false); setError(""); setSize("1");
  }
  function modify(food: Food) {
    selectTab("add");
    edit(food); mark(food.isFavorite);
    setForm({ name: food.name, label: food.servingLabel, kcal: String(food.caloriesPerServing),
      protein: String(food.proteinG ?? ""), carbs: String(food.carbsG ?? ""), fat: String(food.fatG ?? "") });
  }
  function save() {
    if (!portion.name) return setError("Enter a food name.");
    if (!valid) return setError("Enter calories and check that any macros are nonnegative numbers.");
    if (!totals) return setError("Enter a serving amount above zero.");
    const createdAt = new Date().toISOString();
    if (editing) return void submit({ food: { ...editing, ...portion, isFavorite: favorite } });
    const food = !choice && favorite ? { id: randomUUID(), ...portion, isFavorite: true, createdAt } : undefined;
    const log = { ...totals, portion, servings, dateKey: date, name: portion.name, mealType: meal, createdAt,
      id: randomUUID(), customFoodId: food?.id ?? choice?.saved?.id ?? null };
    void submit(food ? { food, log } : { log });
  }
  const match = (f: Portion) => f.name.toLowerCase().includes(query.trim().toLowerCase());
  const saved = foods.filter(match).sort((a,b) => Number(b.isFavorite) - Number(a.isFavorite) || a.name.localeCompare(b.name));
  const seen = new Set(saved.map(f => f.name.toLowerCase()));
  const recent: Portion[] = [];
  for (const { portion: item } of logs) {
    if (!match(item) || seen.has(item.name.toLowerCase())) continue;
    recent.push(item);
    seen.add(item.name.toLowerCase());
    if (recent.length === 12) break;
  }
  function item(p: Portion, food?: Food) {
    return <View key={food?.id ?? p.name} style={[ui.between, { paddingVertical: 5 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={"Choose " + p.name} style={{ flex: 1, gap: 3 }}
        onPress={() => { choose(food ? { portion: p, saved: food } : { portion: p }); setSize("1"); }}>
        <Text style={ui.label}>{food?.isFavorite ? "★  " : ""}{p.name}</Text>
        <Text style={ui.hint}>{p.caloriesPerServing} kcal · {p.servingLabel}</Text>
      </Pressable>
      {food && <Action label="Edit" name={"Edit " + p.name} onPress={() => modify(food)} />}
    </View>;
  }
  return <Sheet title={editing ? "Edit saved food" : "Add food"} busy={busy} close={close}>
    {!editing && <>
      <Segment<"add" | "list"> value={tab} options={[["add", "Quick Add"], ["list", "Favorites / Recent"]]} onSelect={selectTab} />
      <Text style={ui.hint}>{date} · Meal</Text>
      <View style={[ui.row, { flexWrap: "wrap", gap: 5 }]}>
        {mealOptions.map(([key, label]) => <Action key={key} label={label} selected={key === meal} onPress={() => setMeal(key)} />)}
      </View>
    </>}
    {tab === "list" && !choice ? <>
      <Field label="Search foods" value={query} set={search} text />
      {saved.length > 0 && <Text style={ui.label}>Saved foods</Text>}
      {saved.map(food => item(food, food))}
      {recent.length > 0 && <Text style={ui.label}>Recent</Text>}
      {recent.map(p => item(p))}
      {!recent.length && !saved.length && <Text style={ui.hint}>{query ? "No matching foods." : "Log a food using Quick Add to see it here."}</Text>}
    </> : <>
      {choice ? <View style={ui.between}>
        <View style={{ flex: 1 }}><Text style={ui.heading}>{portion.name}</Text><Text style={ui.hint}>{portion.servingLabel} · {portion.caloriesPerServing} kcal</Text></View>
        <Action label="Change" onPress={() => choose(undefined)} />
      </View> : <>
        <Field label="Food name" value={form.name} set={field("name")} text hint="e.g. Greek yogurt" />
        <Field label="Calories per serving" value={form.kcal} set={field("kcal")} />
        <Text style={ui.hint}>Macros per serving · optional</Text>
        <View style={ui.row}>
          <Field label="Protein (g)" value={form.protein} set={field("protein")} />
          <Field label="Carbs (g)" value={form.carbs} set={field("carbs")} />
          <Field label="Fat (g)" value={form.fat} set={field("fat")} />
        </View>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: favorite }} accessibilityLabel="Save to Favorites"
          style={[ui.row, { minHeight: 38 }]} onPress={() => mark(!favorite)}>
          <View style={{ width: 23, height: 23, borderRadius: 7, alignItems: "center", justifyContent: "center",
            borderWidth: 1, borderColor: color.accent, backgroundColor: favorite ? color.accent : color.card }}>
            <Text style={{ color: color.onAccent }}>{favorite ? "✓" : ""}</Text>
          </View>
          <Text style={ui.label}>Save to Favorites</Text>
        </Pressable>
        {(favorite || editing) && <Field label="Serving label (optional)" text value={form.label} set={field("label")} hint="1 scoop, 100g, 1 bowl" />}
      </>}
      {!editing && <>
        <View style={[ui.row, { gap: 5 }]}>
          <Field label="Servings" value={size} set={setSize} />
          {["0.5","1","1.5","2"].map(s => <Action key={s} label={s} selected={size === s} onPress={() => setSize(s)} />)}
        </View>
        {totals && <View style={{ backgroundColor: color.faint, padding: 12, borderRadius: 14 }}>
          <Text style={ui.label}>{totals.calories} kcal</Text>
          {!!macros(totals) && <Text style={ui.hint}>{macros(totals)}</Text>}
        </View>}
      </>}
      {!!error && <Text accessibilityRole="alert" style={ui.error}>{error}</Text>}
      <Button label={editing ? "Save changes" : "Log"} onPress={save} disabled={busy} />
      {editing && <>
        <Text style={ui.hint}>Changes affect saved foods only. Past meals stay in your log.</Text>
        <Action danger label={removing ? "Confirm deletion" : "Delete saved food"} disabled={busy}
          onPress={() => removing ? void submit({ deleteFood: editing.id }) : remove(true)} />
      </>}
    </>}
  </Sheet>;
}
