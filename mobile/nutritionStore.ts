import { defaults, resolveTargets, scaleNutrition, type Food, type FoodLog, type Targets } from "./nutrition.ts";
import { shift } from "./streaks.ts";

interface Database {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
  getAllAsync<T>(sql: string): Promise<T[]>;
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
export type Nutrition = { logs: FoodLog[]; foods: Food[]; targets: Targets };
export type NutritionChange = { targets: Targets } | { deleteLog: string } | { deleteFood: string }
  | { food: Food } | { log: FoodLog; food?: Food };

export async function openNutrition(db: Database) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS custom_foods (
      id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, servingLabel TEXT NOT NULL,
      caloriesPerServing REAL NOT NULL CHECK(caloriesPerServing>=0),
      proteinG REAL, carbsG REAL, fatG REAL, isFavorite INTEGER NOT NULL DEFAULT 0, createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS food_logs (
      id TEXT PRIMARY KEY NOT NULL, dateKey TEXT NOT NULL,
      mealType TEXT NOT NULL CHECK(mealType IN ('breakfast','lunch','dinner','snack')),
      customFoodId TEXT, name TEXT NOT NULL, servings REAL NOT NULL DEFAULT 1 CHECK(servings>0),
      calories INTEGER NOT NULL, proteinG REAL, carbsG REAL, fatG REAL, createdAt TEXT NOT NULL,
      portion TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS food_day ON food_logs(dateKey);
    CREATE TABLE IF NOT EXISTS nutrition_settings (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL);
  `);
  const settings = await db.getFirstAsync<{ value: string }>("SELECT value FROM nutrition_settings WHERE id=1");
  const foods = await db.getAllAsync<Omit<Food, "isFavorite"> & { isFavorite: number }>("SELECT * FROM custom_foods");
  const logs = await db.getAllAsync<Omit<FoodLog, "portion"> & { portion: string }>("SELECT * FROM food_logs ORDER BY createdAt DESC, rowid DESC");
  let current: Nutrition = { targets: settings ? JSON.parse(settings.value) : defaults,
    foods: foods.map(f => ({ ...f, isFavorite: !!f.isFavorite })),
    logs: logs.map(l => ({ ...l, portion: JSON.parse(l.portion) })) };

  async function write(change: NutritionChange) {
    const next = { ...current };
    if ("targets" in change) {
      if (!resolveTargets(change.targets)) throw new Error("Missing target");
      await db.runAsync("INSERT OR REPLACE INTO nutrition_settings VALUES(1,?)", JSON.stringify(change.targets));
      next.targets = change.targets;
    } else if ("deleteLog" in change) {
      await db.runAsync("DELETE FROM food_logs WHERE id=?", change.deleteLog);
      next.logs = current.logs.filter(l => l.id !== change.deleteLog);
    } else if ("deleteFood" in change) {
      // A historical ID is provenance only. No cascade, and no lookup to render a meal.
      await db.runAsync("DELETE FROM custom_foods WHERE id=?", change.deleteFood);
      next.foods = current.foods.filter(f => f.id !== change.deleteFood);
    } else {
      if (change.food) {
        const f = change.food;
        scaleNutrition(f, 1);
        await db.runAsync("INSERT OR REPLACE INTO custom_foods VALUES(?,?,?,?,?,?,?,?,?)",
          f.id, f.name, f.servingLabel, f.caloriesPerServing, f.proteinG, f.carbsG, f.fatG, Number(f.isFavorite), f.createdAt);
        next.foods = [f, ...current.foods.filter(old => old.id !== f.id)];
      }
      if ("log" in change) {
        // Save exact per-serving values as well as rounded totals for repeat logging.
        const l = { ...change.log, ...scaleNutrition(change.log.portion, change.log.servings) };
        if (shift(l.dateKey, 0) !== l.dateKey) throw new Error("Invalid date");
        await db.runAsync("INSERT INTO food_logs VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", l.id, l.dateKey, l.mealType,
          l.customFoodId, l.name, l.servings, l.calories, l.proteinG, l.carbsG, l.fatG, l.createdAt, JSON.stringify(l.portion));
        next.logs = [l, ...current.logs];
      }
    }
    return next;
  }
  let queue = Promise.resolve();
  return {
    initial: current,
    update(change: NutritionChange) {
      const task = queue.then(async () => {
        let next = current;
        await db.withTransactionAsync(async () => { next = await write(change); });
        current = next;
        return next;
      });
      queue = task.then(() => {}, () => {});
      return task;
    },
  };
}
