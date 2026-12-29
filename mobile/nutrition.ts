import { calculateBodyComposition, entryMetrics, inchesToCm, type MeasurementEntry, type Sex } from "../src/index.ts";
import { positive, readSex } from "../src/validation.ts";

export const multipliers = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };
const adjustments = { cut: -400, maintain: 0, bulk: 300 };
export type Profile = { weightKg: number; heightCm?: number; age?: number; sex: Sex; bodyFatPercentage?: number };
type Plan = { activityLevel: keyof typeof multipliers; nutritionGoal: keyof typeof adjustments };
export type Targets = Plan & {
  profile: Profile | null;
  customCalorieTarget: number | null;
  proteinTargetG: number | null;
  carbsTargetG: number | null;
  fatTargetG: number | null;
};
export const defaults: Targets = { activityLevel: "sedentary", nutritionGoal: "maintain", profile: null,
  customCalorieTarget: null, proteinTargetG: null, carbsTargetG: null, fatTargetG: null };

function split(calories: number) {
  return { proteinTargetG: Math.round(calories * 0.3 / 4), carbsTargetG: Math.round(calories * 0.4 / 4),
    fatTargetG: Math.round(calories * 0.3 / 9) };
}

export function calculateBMRAndTDEE(input: Profile & Plan) {
  const { activityLevel, nutritionGoal, bodyFatPercentage } = input;
  const sex = readSex(input.sex);
  const weight = positive(input.weightKg, "Weight");
  if (!Object.hasOwn(multipliers, activityLevel) || !Object.hasOwn(adjustments, nutritionGoal)) throw new Error("Invalid plan");
  const bmr = bodyFatPercentage !== undefined
    ? 370 + 21.6 * calculateBodyComposition(weight, bodyFatPercentage).leanMassKg
    : 10 * weight + 6.25 * positive(input.heightCm, "Height") - 5 * positive(input.age, "Age") + (sex === "male" ? 5 : -161);
  const tdee = bmr * multipliers[activityLevel];
  const floor = sex === "female" ? 1200 : 1500;
  const adjusted = Math.round(tdee + adjustments[nutritionGoal]);
  const calorieTarget = Math.max(floor, adjusted);
  return { bmr, tdee, calorieTarget, ...split(calorieTarget), clamped: adjusted < floor,
    formula: bodyFatPercentage !== undefined ? "Katch-McArdle" : "Mifflin-St Jeor" };
}

export function resolveTargets(settings: Targets) {
  const estimate = settings.profile ? calculateBMRAndTDEE({ ...settings, ...settings.profile }) : null;
  const calories = settings.customCalorieTarget ?? estimate?.calorieTarget;
  if (calories === undefined) return null;
  const suggested = split(positive(calories, "Calories"));
  return { calories, estimate,
    proteinG: settings.proteinTargetG ?? suggested.proteinTargetG,
    carbsG: settings.carbsTargetG ?? suggested.carbsTargetG,
    fatG: settings.fatTargetG ?? suggested.fatTargetG };
}

// Tracker readings are sorted newest first. Keep weight and body fat paired.
export function latestProfile(entries: MeasurementEntry[]) {
  const reading = entries.find(e => entryMetrics(e).weightKg !== undefined) ?? entries[0];
  if (!reading) return {};
  const sex = reading.rawInputs.sex;
  const inputs = entries.map(e => e.rawInputs).filter(r => r.sex === sex);
  const height = "heightCm" in reading.rawInputs || "heightIn" in reading.rawInputs ? reading.rawInputs : inputs.find(r => "heightCm" in r || "heightIn" in r);
  const age = "age" in reading.rawInputs ? reading.rawInputs : inputs.find(r => "age" in r);
  return { sex, weightKg: entryMetrics(reading).weightKg, bodyFatPercentage: reading.bodyFatPercentage,
    heightCm: height && ("heightCm" in height ? height.heightCm : "heightIn" in height ? inchesToCm(height.heightIn) : undefined),
    age: age && "age" in age ? age.age : undefined, timestamp: reading.timestamp };
}

export const meals = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };
export type Meal = keyof typeof meals;
type Macros = { proteinG: number | null; carbsG: number | null; fatG: number | null };
export type Portion = Macros & { name: string; servingLabel: string; caloriesPerServing: number };
export type Food = Portion & { id: string; isFavorite: boolean; createdAt: string };
export type FoodLog = Macros & { id: string; dateKey: string; name: string; mealType: Meal; customFoodId: string | null;
  servings: number; calories: number; createdAt: string; portion: Portion };

const tenth = (n: number) => Math.round((n + Number.EPSILON) * 10) / 10;
export function scaleNutrition(food: Partial<Macros> & { caloriesPerServing: number }, servings: number) {
  positive(servings, "Servings");
  function scaled(n: number) {
    if (!Number.isFinite(n) || n < 0 || n * servings > Number.MAX_SAFE_INTEGER / 10) throw new Error("Invalid amount");
    return n * servings;
  }
  const grams = (n?: number | null) => n == null ? null : tenth(scaled(n));
  return { calories: Math.round(scaled(food.caloriesPerServing)), proteinG: grams(food.proteinG),
    carbsG: grams(food.carbsG), fatG: grams(food.fatG) };
}

export function summarizeDailyNutrition(logs: FoodLog[], dateKey?: string) {
  const byMeal: Record<Meal, FoodLog[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
  let calories = 0, proteinG = 0, carbsG = 0, fatG = 0, incomplete = false;
  for (const log of logs) {
    if (dateKey !== undefined && log.dateKey !== dateKey) continue;
    byMeal[log.mealType].push(log);
    calories += log.calories;
    proteinG += log.proteinG ?? 0;
    carbsG += log.carbsG ?? 0;
    fatG += log.fatG ?? 0;
    if (log.proteinG === null || log.carbsG === null || log.fatG === null) incomplete = true;
  }
  return { calories, proteinG: tenth(proteinG), carbsG: tenth(carbsG), fatG: tenth(fatG), incomplete, byMeal };
}
