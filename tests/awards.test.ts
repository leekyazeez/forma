import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createEntry } from "../src/index.ts";
import { initialFitness, shift } from "../mobile/streaks.ts";
import { calculateLevelFromXp, earnedAwards, getDashboardStatusMessage, isRecord, totalXp, type History } from "../mobile/awardsConfig.ts";
import { openAwards } from "../mobile/awardStore.ts";

const day = "2026-01-25";
function history(days: number): History {
  const rows = Array.from({length:days},(_,i) => ({
    id:String(i),dateKey:shift(day,-i),createdAt:day,status:i<3 ? "workout" as const : "rest" as const,tag:null,note:null,
  }));
  return {fitness:{...initialFitness,rows},entries:[],nutrition:{logs:[]}};
}
const baseline = createEntry({id:"a",timestamp:"2025-01-01T12:00:00Z",method:"navy",
  rawInputs:{heightCm:180,waistCm:92,neckCm:40,sex:"male"}});
const bmi = createEntry({id:"b",timestamp:"2025-02-01T12:00:00Z",method:"deurenberg",
  rawInputs:{heightCm:180,weightKg:65,age:22,sex:"male"}});
test("XP derives from saved activity and unique unlocks, levels roll over at 250",()=>{
  const h = history(7);
  h.entries = [baseline];
  h.nutrition.logs = [{}];
  assert.equal(totalXp(h,{first_measure:day}), 155);
  assert.equal(calculateLevelFromXp(0).level,1);
  assert.equal(calculateLevelFromXp(249).remaining,1);
  assert.deepEqual(calculateLevelFromXp(500),{level:3,progress:0,remaining:250});
});
test("streak awards include rest, weekly targets count workouts, historical streaks survive gaps",()=>{
  assert.deepEqual(earnedAwards(history(0),day),[]);
  assert.deepEqual(earnedAwards(history(1),day),["first_checkin"]);
  assert.deepEqual(earnedAwards(history(3),day),["first_checkin","streak_3","weekly_goal_1"]);
  assert.deepEqual(earnedAwards(history(30),shift(day,10)),["first_checkin","streak_3","streak_7","streak_30","weekly_goal_1"]);
});
test("baseline, drop, photo and food unlocks use stored values and independent methods",()=>{
  const h = history(0);
  h.entries = [bmi,baseline];
  assert.deepEqual(earnedAwards(h,day),["first_measure"]);
  const next = {...baseline,id:"c",timestamp:"2025-04-01T12:00:00Z",bodyFatPercentage:baseline.bodyFatPercentage-0.99};
  h.entries.unshift(next);
  assert.deepEqual(earnedAwards(h,day),["first_measure"]);
  next.bodyFatPercentage = baseline.bodyFatPercentage-1;
  next.rawInputs = {...baseline.rawInputs,photos:{front:"progress.jpg"}};
  h.nutrition.logs = [{}];
  assert.deepEqual(earnedAwards(h,day),["first_measure","first_drop","first_photo","first_food"]);
  assert.ok(isRecord(next,[baseline,bmi]));
  assert.equal(isRecord(baseline,[next]),false);
  assert.ok(isRecord(baseline,[next],baseline.bodyFatPercentage));
});
test("SQLite retains original unlock dates and never awards duplicate credit",async()=>{
  const db = new DatabaseSync(":memory:");
  const adapter = {
    execAsync:async(sql:string)=>db.exec(sql),
    getAllAsync:async<T>(sql:string)=>db.prepare(sql).all() as T[],
    runAsync:async(sql:string,...args:string[])=>db.prepare(sql).run(...args),
  };
  const store = await openAwards(adapter);
  const first = await store.unlock(["streak_3","streak_3"]);
  assert.deepEqual(first.fresh,["streak_3"]);
  const again = await openAwards(adapter);
  assert.deepEqual(await again.unlock(["streak_3"]),{dates:first.dates,fresh:[]});
  db.close();
});
test("dashboard messages respond to recovery, goals and progress",()=>{
  const base = {streak:0,remaining:3};
  assert.match(getDashboardStatusMessage(base),/fresh/);
  assert.match(getDashboardStatusMessage({...base,checked:"rest"}),/Rest/);
  assert.match(getDashboardStatusMessage({...base,remaining:1}),/1 workout/);
  assert.match(getDashboardStatusMessage({...base,drop:1.4}),/1.4/);
});
