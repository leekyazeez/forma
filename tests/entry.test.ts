import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateBodyFat, createEntry, parseEntry, ValidationError, type EntryDraft,
} from "../src/index.ts";

const draft = {
  id: "tape-1",
  timestamp: "2024-02-29T16:30:40.123+05:30",
  method: "navy",
  rawInputs: { sex: "female", heightIn: 65, waistIn: 29, hipsIn: 38, neckIn: 13 },
} as const satisfies EntryDraft;

test("entries contain exactly the five schema fields and a snapshot in the original units", () => {
  const rawInputs = { ...draft.rawInputs, waistIn: 29 };
  const entry = createEntry({ ...draft, rawInputs });
  rawInputs.waistIn = 35;
  assert.ok(Object.isFrozen(entry.rawInputs));
  assert.deepEqual(entry, { ...draft, bodyFatPercentage: calculateBodyFat(draft) });
  assert.deepEqual(parseEntry(JSON.parse(JSON.stringify(entry))), entry);
});

test("reading and recalculating a historical entry leaves the stored value intact", () => {
  const stored = { ...draft, bodyFatPercentage: 24 };
  const entry = parseEntry(stored);
  assert.equal(entry.bodyFatPercentage, 24);
  assert.equal(calculateBodyFat(entry), calculateBodyFat(draft));
  assert.notEqual(calculateBodyFat(entry), 24);
  assert.deepEqual(entry, stored);
});

test("timestamps require a real date, clock time and explicit offset", () => {
  for (const timestamp of [
    "", "yesterday", "2026-03-10", "2026-03-10T10:30:00", "2025-02-29T15:20:00Z",
    "2024-02-30T00:10:00+01:00", "2026-04-31T09:00:00Z", "2026-04-10T24:00:00Z",
    "2026-04-10T12:00:00+28:00",
  ]) {
    assert.throws(() => createEntry({ ...draft, timestamp }), /timestamp/i);
  }
  assert.throws(() => createEntry({ ...draft, id: "   " }), /ID/);
});

test("stored entries reject missing, mistyped or mismatched fields", () => {
  const entry = createEntry(draft);
  for (const broken of [
    null, [], {}, { ...entry, id: 2 }, { ...entry, timestamp: null }, { ...entry, extra: true },
    { ...entry, method: "unknown" }, { ...entry, method: "deurenberg" },
    { ...entry, rawInputs: null }, { ...entry, rawInputs: {} },
    ...[undefined, "31", -1, 0, 100, 101, NaN, Infinity].map(
      (bodyFatPercentage) => ({ ...entry, bodyFatPercentage }),
    ),
  ]) {
    assert.throws(() => parseEntry(broken), ValidationError);
  }
});
