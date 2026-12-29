import { kgToPounds, poundsToKg, type Sex, type Method } from "../src/index.ts";
import { editHeight, emptyHeight, type HeightDraft } from "./height.ts";
import { decimal, type Units, type FormValues } from "./measurements.ts";

export type Timer = 0 | 3 | 5 | 10;
export type UserProfile = {
  heightCm: number | null; weightKg: number | null; sex: Sex | null;
  age: number | null; initials: string | null; preferredCameraTimer: Timer;
};
export const emptyProfile: UserProfile = {
  heightCm:null, weightKg:null, sex:null, age:null, initials:null, preferredCameraTimer:3,
};

export function profileFields(profile: UserProfile, units: Units) {
  const kg = profile.weightKg;
  return {
    height: profile.heightCm === null ? emptyHeight : editHeight(emptyHeight,"cm",String(profile.heightCm)),
    weight: kg === null ? "" : units === "metric" ? String(Number(kg.toFixed(4))) : String(Number(kgToPounds(kg).toFixed(4))),
    age: profile.age?.toString() ?? "",
    sex: profile.sex,
  };
}

export function weightInKg(text: string, units: Units) {
  if (!text.trim()) return null;
  const n = decimal(text);
  if (!(n > 0)) throw Error("Enter a positive weight.");
  return units === "imperial" ? poundsToKg(n) : n;
}

// Only fields used by this method can update the profile. Never feed rounded
// imperial display values back into an unchanged metric value.
export function measurementPatch(p: UserProfile, units: Units, method: Method, sex: Sex,
  height: HeightDraft, values: FormValues) {
  const patch: Partial<UserProfile> = {};
  if (sex !== (p.sex ?? "male")) patch.sex = sex;
  const cm = decimal(height.cm);
  if (method !== "jacksonPollock3" && cm > 0 && Math.abs(cm - (p.heightCm ?? 0)) > 1e-6) patch.heightCm = cm;
  const age = decimal(values.age ?? "");
  if (method !== "navy" && age > 0 && age !== p.age) patch.age = age;
  const text = values.weight ?? "";
  if (decimal(text) > 0) {
    const kg = weightInKg(text,units)!;
    if (Math.abs(kg - (p.weightKg ?? 0)) > 0.0001) patch.weightKg = kg;
  }
  if (!p.sex && Object.keys(patch).length) patch.sex = sex;
  return patch;
}

type DB = {
  execAsync(sql:string): Promise<void>;
  getFirstAsync<T>(sql:string): Promise<T | null>;
  runAsync(sql:string, value:string): Promise<unknown>;
};
export async function openProfile(db: DB) {
  await db.execAsync("CREATE TABLE IF NOT EXISTS user_profile (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)");
  const row = await db.getFirstAsync<{data:string}>("SELECT data FROM user_profile WHERE id=1");
  let current: UserProfile = {...emptyProfile, ...(row ? JSON.parse(row.data) : {})};
  let tail = Promise.resolve();
  function update(patch: Partial<UserProfile>) {
    const task = tail.then(async () => {
      const next = {...current,...patch};
      next.initials = Array.from(next.initials?.trim().toUpperCase() ?? "").slice(0,2).join("") || null;
      if (![0,3,5,10].includes(next.preferredCameraTimer)) throw Error("Invalid timer");
      if (next.age !== null && (!Number.isInteger(next.age) || next.age < 1 || next.age > 120))
        throw Error("Enter a whole age from 1 to 120.");
      for (const value of [next.heightCm,next.weightKg]) {
        if (value !== null && (!Number.isFinite(value) || value <= 0)) throw Error("Enter positive measurements.");
      }
      await db.runAsync("INSERT OR REPLACE INTO user_profile(id,data) VALUES(1,?)",JSON.stringify(next));
      current = next;
      return next;
    });
    tail = task.then(() => {},() => {});
    return task;
  }
  return {initial:current,update};
}
