import test from "node:test";
import assert from "node:assert/strict";
import { changeReminder, covered, defaults, initialLock, readSettings, transition, type DeviceSettings, type ReminderChange } from "../mobile/device.ts";

test("cold launch, interrupted authentication and manual retry", () => {
  let s = initialLock(true, "active");
  assert.ok(covered(s) && s.auto);
  s = transition(s, "prompt");
  s = transition(s, "inactive");
  s = transition(s, { generation: 0, success: false });
  s = transition(s, "active");
  assert.ok(covered(s) && !s.auto);
  s = transition(s, "prompt");
  s = transition(s, { generation: 0, success: true });
  assert.ok(!covered(s));
  const inactive = transition(s, "inactive");
  assert.ok(covered(inactive));
  assert.deepEqual(transition(inactive, "active"), s);
});

test("background invalidates outstanding unlocks and arms one prompt", () => {
  const off = initialLock(false, "active");
  assert.ok(!covered(transition(off, "background")));
  let s = transition(off, "enable");
  assert.ok(!covered(s));
  s = transition(s, "background");
  s = transition(s, "active");
  assert.ok(covered(s) && s.auto);
  s = transition(s, "prompt");
  const old = s.generation;
  s = transition(transition(s, "background"), "active");
  s = transition(s, { generation: old, success: true });
  assert.ok(covered(s) && s.auto);
  s = transition(s, "prompt");
  s = transition(s, { generation: s.generation, success: true });
  assert.ok(!covered(s));
  assert.ok(!covered(transition(transition(s, "disable"), "background")));
});

function mock(allowed = true) {
  let state = readSettings(null);
  const events: string[] = [];
  const api = {
    async permission() { events.push("permission"); return allowed; },
    async schedule({ weekday, hour, minute }: { weekday: number; hour: number; minute: number }) {
      events.push([weekday, hour, minute].join("/"));
      return "id" + events.length;
    },
    async cancel(id: string) { events.push("cancel " + id); },
  };
  const save = async (next: DeviceSettings) => { state = readSettings(JSON.stringify(next)); };
  return { events, api, state: () => state, change: (patch: ReminderChange) => changeReminder(state, patch, api, save) };
}

test("weekly default, rescheduling, disabling and editing while off", async () => {
  const m = mock();
  assert.deepEqual(m.state(), defaults);
  await m.change({ reminderEnabled: true });
  await m.change({ reminderWeekday: 7 });
  await m.change({ reminderHour: 23, reminderMinute: 59 });
  await m.change({ reminderEnabled: false });
  await m.change({ reminderHour: 12 });
  assert.equal(m.state().reminderNotificationId, null);
  assert.deepEqual(m.events, ["permission", "1/8/0", "cancel id2", "7/8/0", "cancel id4", "7/23/59", "cancel id6"]);
});

test("denial leaves reminder off and directs user to Settings", async () => {
  const m = mock(false);
  assert.match(String(await m.change({ reminderEnabled: true })), /Settings/);
  assert.deepEqual(m.events, ["permission"]);
  assert.deepEqual(m.state(), defaults);
});

test("failed replacement stays off and failed persistence cancels new schedule", async () => {
  const m = mock();
  await m.change({ reminderEnabled: true });
  m.api.schedule = async () => { throw new Error("unavailable"); };
  await assert.rejects(m.change({ reminderHour: 5 }));
  assert.equal(m.state().reminderEnabled, false);
  const fresh = mock();
  await assert.rejects(changeReminder(defaults, { reminderEnabled: true }, fresh.api, async () => { throw new Error("disk"); }));
  assert.equal(fresh.events.at(-1), "cancel id2");
});
