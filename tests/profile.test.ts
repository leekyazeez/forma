import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { emptyProfile, measurementPatch, openProfile, profileFields, weightInKg } from "../mobile/profile.ts";
import { startCountdown } from "../mobile/countdown.ts";

test("profile and last timer share one durable row without overwriting each other",async()=>{
  const sqlite = new DatabaseSync(":memory:");
  const db = {
    execAsync:async(sql:string)=>sqlite.exec(sql),
    getFirstAsync:async<T>(sql:string)=>(sqlite.prepare(sql).get() ?? null) as T|null,
    runAsync:async(sql:string,data:string)=>sqlite.prepare(sql).run(data),
  };
  const store = await openProfile(db);
  assert.deepEqual(store.initial,emptyProfile);
  await Promise.all([store.update({heightCm:165.1,age:32,sex:"female",initials:" adz "}),store.update({preferredCameraTimer:0})]);
  await assert.rejects(store.update({age:1.5}));
  await store.update({weightKg:62});
  assert.deepEqual((await openProfile(db)).initial,{heightCm:165.1,age:32,sex:"female",initials:"AD",weightKg:62,preferredCameraTimer:0});
  assert.equal(sqlite.prepare("SELECT * FROM user_profile").all().length,1);
  sqlite.close();
});

test("profile conversion and method-specific patches preserve hidden fields",()=>{
  const p = {...emptyProfile,sex:"female" as const,heightCm:180.03,weightKg:weightInKg("135","imperial"),age:30};
  const fields = profileFields(p,"imperial");
  assert.deepEqual(fields.height,{cm:"180.03",feet:"5",inches:"10.9",source:"metric"});
  assert.equal(fields.weight,"135");
  assert.equal(fields.age,"30");
  assert.deepEqual(measurementPatch(p,"imperial","deurenberg","female",fields.height,{age:"30",weight:"135"}),{});
  assert.deepEqual(measurementPatch(p,"metric","navy","female",fields.height,{age:"42",weight:"63"}),{weightKg:63});
  assert.deepEqual(measurementPatch(p,"metric","jacksonPollock3","female",fields.height,{age:"31"}),{age:31});
});

test("timer off is immediate, other settings tick once per second and fire exactly once",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  for (const n of [0,3,5,10] as const) {
    const ticks:number[] = [];
    let shots = 0;
    startCountdown(n,k=>ticks.push(k),()=>shots++);
    for (let i=0;i<n;i++) {
      assert.equal(shots,0);
      assert.equal(ticks.at(-1),n-i);
      t.mock.timers.tick(1000);
    }
    t.mock.timers.tick(10000);
    assert.equal(shots,1);
    assert.equal(ticks.length,n);
  }
});

test("cancelling before shutter prevents all later ticks and photos",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const ticks:number[] = [];
  const cancel = startCountdown(3,n=>ticks.push(n),()=>assert.fail("unexpected capture"));
  t.mock.timers.tick(1000);
  cancel();
  t.mock.timers.tick(12000);
  assert.deepEqual(ticks,[3,2]);
});
