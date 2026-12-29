import { GlassCard } from "../mobile/ui.tsx";
import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useToday } from "../mobile/useToday.ts";
import { useTheme } from "../mobile/ThemeProvider.tsx";
import { useTracker } from "../mobile/tracker.tsx";
import { shift } from "../mobile/streaks.ts";
import { meals, resolveTargets, summarizeDailyNutrition, type Meal } from "../mobile/nutrition.ts";
import { Action, Bar, Field, Sheet } from "../mobile/NutritionUI.tsx";
import { NutritionTargets } from "../mobile/NutritionTargets.tsx";
import { AddFood, macros } from "../mobile/AddFood.tsx";
import { PillButton, ScreenContainer } from "../mobile/ui.tsx";
import { Plus } from "../mobile/icons.ts";

function defaultMeal(): Meal {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 18 ? "snack" : "dinner";
}

export default function NutritionScreen() {
  const { color, ui, methods } = useTheme();
  const { nutrition, updateNutrition } = useTracker();
  const today = useToday();
  const [day, setDay] = useState<string>();
  const date = day ?? today;
  const [text, setText] = useState("");
  const [modal, open] = useState<"add" | "targets" | "date" | null>(null);
  const [meal, setMeal] = useState(defaultMeal);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const { action } = useLocalSearchParams<{ action?: string }>();
  const router = useRouter();
  const totals = summarizeDailyNutrition(nutrition.logs, date);
  const target = resolveTargets(nutrition.targets);
  const difference = (target?.calories ?? 0) - totals.calories;
  const close = () => open(null);
  useEffect(() => {
    if (!action) return;
    setDay(undefined); setMeal(defaultMeal());
    open(action === "add" || action === "targets" ? action : null);
    router.setParams({ action: "" });
  }, [action, router]);
  function pick(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || shift(value, 0) !== value) {
      setError("Enter a valid date in YYYY-MM-DD format.");
      return;
    }
    setDay(value === today ? undefined : value);
    setError(""); setConfirm(""); close();
  }
  function add(key: Meal) { setMeal(key); open("add"); }
  async function erase(id: string) {
    try { await updateNutrition({ deleteLog: id }); setConfirm(""); setError(""); }
    catch { setError("Couldn’t delete the meal. Try again."); }
  }

  return <ScreenContainer resetOnFocus>
    <View style={ui.between}>
      <Text accessibilityRole="header" style={ui.title}>Nutrition</Text>
      <Action label="Targets" onPress={() => open("targets")} />
    </View>
    <View style={ui.between}>
      <Action label="‹" name="Previous day" onPress={() => pick(shift(date, -1))} />
      <Pressable accessibilityRole="button" accessibilityLabel="Choose date" style={{ alignItems: "center" }}
        onPress={() => { setText(date); setError(""); open("date"); }}>
        <Text style={ui.label}>{date === today ? "Today" : new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long" })}</Text>
        <Text style={ui.hint}>{date}</Text>
      </Pressable>
      <Action label="›" name="Next day" onPress={() => pick(shift(date, 1))} />
    </View>
    <GlassCard style={[{ gap: 14 }]}>
      <View style={[ui.between, { flexWrap: "wrap" }]}>
        <View style={[ui.row, { alignItems: "baseline" }]}>
          <Text style={ui.title}>{totals.calories}</Text>
          <Text style={ui.hint}>/ {target?.calories ?? "—"} kcal</Text>
        </View>
        {target ? <Text style={[ui.label, { color: difference < 0 ? color.danger : color.accent }]}>
          {difference < 0 ? "Over by " + -difference : difference + " left"}
        </Text> : <Action label="Set Target" onPress={() => open("targets")} />}
      </View>
      <Bar amount={totals.calories} target={target?.calories} ink={target && difference < 0 ? color.danger : color.accent} />
      <View style={ui.row}>
        {([["proteinG", "Protein", color.accent], ["carbsG", "Carbs", methods.deurenberg.color],
          ["fatG", "Fat", methods.jacksonPollock3.color]] as const).map(([key, label, ink]) =>
          <View key={key} style={{ flex: 1, gap: 6 }}>
            <Text style={ui.label}>{label}</Text>
            <Text style={ui.hint}>{totals[key]} / {target?.[key] ?? "—"} g</Text>
            <Bar amount={totals[key]} target={target?.[key]} ink={ink} />
          </View>)}
      </View>
      {totals.incomplete && <Text style={ui.hint}>Macro totals include only the amounts you entered.</Text>}
      <PillButton label="Add Food" icon={Plus} onPress={() => add(defaultMeal())} />
    </GlassCard>
    {!!error && !modal && <Text style={ui.error}>{error}</Text>}
    {(Object.keys(meals) as Meal[]).map(key => <GlassCard key={key} style={[ui.block]}>
      <View style={ui.between}>
        <Text style={ui.heading}>{meals[key]}</Text>
        <View style={ui.row}>
          <Text style={ui.hint}>{totals.byMeal[key].reduce((n, l) => n + l.calories, 0)} kcal</Text>
          <Action label="+" name={"Add to " + meals[key]} onPress={() => add(key)} />
        </View>
      </View>
      {totals.byMeal[key].map(l => <View key={l.id} style={{ borderTopWidth: 1, borderColor: color.border, paddingTop: 12, gap: 6 }}>
        <View style={ui.between}>
          <Text style={[ui.label, { flex: 1 }]}>{l.name}</Text>
          <Text style={ui.label}>{l.calories} kcal</Text>
        </View>
        <View style={ui.between}>
          <View style={{ flex: 1 }}>
            <Text style={ui.hint}>{l.servings} × {l.portion.servingLabel}</Text>
            {!!macros(l) && <Text style={ui.hint}>{macros(l)}</Text>}
          </View>
          {confirm === l.id ? <><Action label="Cancel" onPress={() => setConfirm("")} />
            <Action danger label="Confirm" onPress={() => void erase(l.id)} /></>
            : <Action danger label="Delete" name={"Delete " + l.name} onPress={() => setConfirm(l.id)} />}
        </View>
      </View>)}
    </GlassCard>)}
    {modal === "add" && <AddFood date={date} initialMeal={meal} close={close} />}
    {modal === "targets" && <NutritionTargets close={close} />}
    {modal === "date" && <Sheet title="Choose date" close={() => { setError(""); close(); }}>
      <Field text label="Date (YYYY-MM-DD)" value={text} set={setText} />
      {!!error && <Text style={ui.error}>{error}</Text>}
      <PillButton label="Go to date" onPress={() => pick(text.trim())} />
      <Action label="Back to today" onPress={() => pick(today)} />
    </Sheet>}
  </ScreenContainer>;
}
