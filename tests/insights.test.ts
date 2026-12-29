import assert from "node:assert/strict";
import test from "node:test";
import { createEntry } from "../src/index.ts";
import { series, periodStats, longestSeries } from "../mobile/insights.ts";
import { initialFitness } from "../mobile/streaks.ts";
import type { FoodLog } from "../mobile/nutrition.ts";

test("metric selection separates methods and ignores missing weights", () => {
  const timestamp = "2026-05-01T12:00:00Z";
  const navy = createEntry({ id: "a", timestamp, method: "navy", rawInputs: { sex: "male", heightCm: 180, neckCm: 40, waistCm: 90 } });
  const bmi = createEntry({ id: "b", timestamp, method: "deurenberg", rawInputs: { sex: "male", heightCm: 180, weightKg: 81, age: 30 } });
  const values = (metric: "navy" | "deurenberg" | "weight") => series(metric, [navy,bmi], [], false).map(p => p.value);
  assert.deepEqual(values("navy"), [navy.bodyFatPercentage]);
  assert.deepEqual(values("deurenberg"), [bmi.bodyFatPercentage]);
  assert.deepEqual(values("weight"), [81]);
});

test("calories aggregate by saved day before averaging", () => {
  const food = (dateKey: string, calories: number): FoodLog => {
    const portion = { proteinG: null, carbsG: null, fatG: null, name: "Fruit", caloriesPerServing: calories, servingLabel: "cup" };
    return { ...portion, portion, id: dateKey + calories, dateKey, calories, mealType: "snack", customFoodId: null, servings: 1, createdAt: "2026-01-04T10:00:00Z" };
  };
  const points = series("calories", [], [food("2026-01-03",100),food("2026-01-01",200),food("2026-01-03",300)],false);
  assert.deepEqual(points.map(p => p.value), [200,400]);
  assert.deepEqual(periodStats(points,"2026-01-04","seven"), {value:300,delta:undefined});
});

test("calendar periods cross years, start Monday and exclude future readings", () => {
  const points = ["2025-12-01","2025-12-28","2025-12-29","2026-01-01","2026-01-03"].map((day,i) => ({day,value:i*2}));
  const today = "2026-01-02";
  for (const key of ["month","year"] as const) assert.deepEqual(periodStats(points,today,key), {value:6,delta:4});
  assert.deepEqual(periodStats(points,today,"week"),{value:5,delta:3});
  assert.equal(periodStats(points,today,"seven").value,4);
});

test("longest series includes rest days and freezes only through today", () => {
  const rows = ["2025-12-31","2026-01-02","2026-01-03"].map(dateKey => ({dateKey, id:dateKey, createdAt:dateKey, status:"rest" as const, tag:null, note:null}));
  assert.equal(longestSeries({...initialFitness, rows, frozen:["2026-01-01"]},"2026-01-02"),3);
});
