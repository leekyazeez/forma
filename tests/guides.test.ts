import test from "node:test";
import assert from "node:assert/strict";
import { defaults, readSettings, shouldStartSetup } from "../mobile/device.ts";

const blank = {heightCm:null,weightKg:null};
test("fresh installs start setup, while partially filled profiles and existing logs bypass it",()=>{
  assert.ok(shouldStartSetup(readSettings(null),blank,false));
  assert.ok(!shouldStartSetup(defaults,blank,true));
  assert.ok(!shouldStartSetup(defaults,{...blank,heightCm:180},false));
  assert.ok(!shouldStartSetup(defaults,{...blank,weightKg:72},false));
});
test("legacy device settings keep privacy choices and independently persist both guide flags",()=>{
  const old = readSettings(JSON.stringify({...defaults,privacyLockEnabled:true,hasCompletedSetup:undefined,hasCompletedTour:undefined}));
  assert.deepEqual(old,{...defaults,privacyLockEnabled:true});
  const skipped = readSettings(JSON.stringify({...old,hasCompletedSetup:true}));
  assert.ok(!shouldStartSetup(skipped,blank,false));
  assert.equal(skipped.hasCompletedTour,false);
  assert.ok(readSettings(JSON.stringify({...skipped,hasCompletedTour:true})).hasCompletedTour);
});
