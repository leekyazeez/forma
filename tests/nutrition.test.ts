import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { calculateBMRAndTDEE, defaults, latestProfile, resolveTargets, scaleNutrition, summarizeDailyNutrition,
  type Food, type FoodLog, type Profile } from "../mobile/nutrition.ts";
import { openNutrition } from "../mobile/nutritionStore.ts";
import { localDay } from "../mobile/trends.ts";

const male: Profile = { weightKg: 80, heightCm: 180, age: 30, sex: "male" };
const female: Profile = { weightKg: 60, heightCm: 160, age: 30, sex: "female" };

test("Katch-McArdle uses lean mass, including profiles without height or age", () => {
  const result = calculateBMRAndTDEE({ ...defaults, weightKg: 80, sex: "male", bodyFatPercentage: 20 });
  assert.equal(result.formula, "Katch-McArdle");
  assert.equal(result.bmr, 1752.4);
  assert.equal(result.calorieTarget, 2103);
  assert.equal(calculateBMRAndTDEE({ ...defaults, ...female, bodyFatPercentage: 25 }).bmr, 1342);
  assert.throws(() => calculateBMRAndTDEE({ ...defaults, ...female, bodyFatPercentage: 100 }));
  assert.throws(() => calculateBMRAndTDEE({ ...defaults, ...female, weightKg: 0 }));
});

test("Mifflin-St Jeor, activity levels, adjustments and both floors", () => {
  const base = { ...defaults, ...male };
  assert.equal(calculateBMRAndTDEE(base).formula, "Mifflin-St Jeor");
  assert.equal(calculateBMRAndTDEE(base).bmr, 1780);
  assert.equal(calculateBMRAndTDEE({ ...defaults, ...female }).bmr, 1289);
  for (const [activityLevel, expected] of [["sedentary", 2136], ["light", 2447.5],
    ["moderate", 2759], ["active", 3070.5], ["very_active", 3382]] as const) {
    assert.equal(calculateBMRAndTDEE({ ...base, activityLevel }).tdee, expected);
  }
  assert.equal(calculateBMRAndTDEE({ ...base, nutritionGoal: "bulk" }).calorieTarget, 2436);
  assert.equal(calculateBMRAndTDEE({ ...base, nutritionGoal: "cut" }).calorieTarget, 1736);
  assert.equal(calculateBMRAndTDEE({ ...defaults, ...female, nutritionGoal: "cut" }).calorieTarget, 1200);
  assert.equal(calculateBMRAndTDEE({ ...base, weightKg: 50, nutritionGoal: "cut" }).calorieTarget, 1500);
  assert.throws(() => calculateBMRAndTDEE({ ...base, age: NaN }));
  assert.deepEqual(resolveTargets({ ...defaults, customCalorieTarget: 2000, proteinTargetG: 125 }),
    { estimate: null, calories: 2000, proteinG: 125, carbsG: 200, fatG: 67 });
});

test("latest weighted entry supplies paired body fat and imperial measurements", () => {
  const profile = latestProfile([
    { id: "new", method: "navy", timestamp: "2026-05-01T12:00:00Z", bodyFatPercentage: 18,
      rawInputs: { sex: "male", neckCm: 40, waistCm: 80, heightCm: 180 } },
    { id: "old", method: "deurenberg", timestamp: "2026-04-01T12:00:00Z", bodyFatPercentage: 22,
      rawInputs: { sex: "male", heightIn: 70, weightLb: 150, age: 32 } },
  ]);
  assert.equal(profile.bodyFatPercentage, 22);
  assert.equal(profile.weightKg, 68.0388555);
  assert.equal(profile.age, 32);
  assert.equal(profile.heightCm, 177.8);
});

const food: Food = { id: "oats", name: "Oats", servingLabel: "1 bowl", caloriesPerServing: 203, proteinG: 7.5,
  carbsG: null, fatG: 0, isFavorite: true, createdAt: "2026-05-01T12:00:00Z" };
const log: FoodLog = { id: "one", name: food.name, portion: food, mealType: "breakfast", customFoodId: food.id,
  dateKey: "2026-04-30", createdAt: "2026-05-01T06:00:00Z", servings: 1.5, ...scaleNutrition(food, 1.5) };

test("fractional serving rounding preserves unknown and zero macros", () => {
  assert.deepEqual(scaleNutrition(food, 1.5), { calories: 305, proteinG: 11.3, carbsG: null, fatG: 0 });
  for (const v of [0, -1, NaN, Infinity]) assert.throws(() => scaleNutrition(food, v));
  assert.throws(() => scaleNutrition({ ...food, fatG: -4 }, 1));
});

test("group and total by the selected local date, independent of the save timestamp", () => {
  const day = localDay(new Date(2026, 3, 30, 23, 59));
  const summary = summarizeDailyNutrition([log, { ...log, id: "two", mealType: "snack", carbsG: 20 },
    { ...log, id: "three", dateKey: "2026-05-01", mealType: "dinner" }], day);
  assert.equal(summary.calories, 610);
  assert.equal(summary.proteinG, 22.6);
  assert.equal(summary.carbsG, 20);
  assert.equal(summary.incomplete, true);
  assert.deepEqual(summary.byMeal.breakfast, [log]);
  assert.equal(summary.byMeal.dinner.length, 0);
  assert.equal(summary.byMeal.snack.length, 1);
});

test("SQLite reopens targets and immutable portions, and rolls back partially saved favorites", async t => {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  const db = {
    execAsync: async (sql: string) => sqlite.exec(sql),
    getFirstAsync: async <T>(sql: string) => (sqlite.prepare(sql).get() as T | undefined) ?? null,
    getAllAsync: async <T>(sql: string) => sqlite.prepare(sql).all() as T[],
    runAsync: async (sql: string, ...args: (number | string | null)[]) => sqlite.prepare(sql).run(...args),
    async withTransactionAsync(task: () => Promise<void>) {
      sqlite.exec("BEGIN");
      try { await task(); sqlite.exec("COMMIT"); } catch (error) { sqlite.exec("ROLLBACK"); throw error; }
    },
  };
  const store = await openNutrition(db);
  await store.update({ food, log });
  await store.update({ targets: { ...defaults, customCalorieTarget: 2000 } });
  await store.update({ food: { ...food, name: "Modified", caloriesPerServing: 500 } });
  const edited = (await openNutrition(db)).initial;
  assert.equal(edited.foods[0]?.name, "Modified");
  assert.equal(edited.logs[0]?.calories, 305);
  await store.update({ deleteFood: food.id });
  await assert.rejects(store.update({ food, log }));
  const reopened = await openNutrition(db);
  assert.deepEqual(reopened.initial.foods, []);
  assert.deepEqual(reopened.initial.logs, [log]);
  assert.equal(reopened.initial.targets.customCalorieTarget, 2000);
  await reopened.update({ deleteLog: log.id });
  assert.deepEqual((await openNutrition(db)).initial.logs, []);
});
