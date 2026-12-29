import assert from "node:assert/strict";
import test from "node:test";
import { csvCell, exportCSV, exportBackup, parseBackup } from "../mobile/backup.ts";
import { parseEntry } from "../src/index.ts";

const entry = parseEntry({ id: "one", timestamp: "2026-01-01T00:00:00Z", method: "navy", bodyFatPercentage: 25,
  rawInputs: { sex: "male", heightCm: 180, neckCm: 40, waistCm: 90, weightKg: 80,
    checklist: { morning: true, fasting: false, relaxed: true },
    photos: { front: "00000000-1111-2222-3333-444444444444.jpg" } } });
const prefs = { primaryMethod: "navy", units: "imperial", goals: { bodyFat: 22, waistCm: 82 } } as const;

test("CSV quotes delimiters, quotes and newlines and preserves empty and zero cells", () => {
  assert.equal(csvCell('a,"b"\r\nc'), '"a,""b""\r\nc"');
  assert.equal(csvCell(0), "0");
  assert.equal(csvCell(undefined), "");
  assert.equal(csvCell(false), "false");
  const csv = exportCSV([entry]);
  const [header, row] = csv.trim().split("\r\n");
  assert.equal(header!.split(",").length, row!.split(",").length);
  assert.match(row!, /,navy,25,80,20,60,2,male,/);
  assert.match(row!, /true,false,true$/);
  assert.doesNotMatch(csv, /jpg|photos/i);
});

test("backup roundtrip preserves historical percentage, settings and checklist without photo paths", () => {
  const text = exportBackup([entry], prefs);
  assert.doesNotMatch(text, /photos|jpg/i);
  const backup = parseBackup(text);
  assert.deepEqual(backup.preferences, prefs);
  assert.equal(backup.entries[0]!.bodyFatPercentage, 25);
  assert.deepEqual(backup.entries[0]!.rawInputs.checklist, entry.rawInputs.checklist);
  assert.ok(entry.rawInputs.photos?.front);
});

test("invalid sections, untrusted file references and malformed rows fail validation", () => {
  const good = JSON.parse(exportBackup([entry], prefs));
  assert.throws(() => parseBackup("{"));
  for (const patch of [{ version: 2 }, { settings: {} }, { goals: { waistCm: -3 } }, { entries: {} },
    { entries: [entry] }, { entries: [good.entries[0], { ...good.entries[0], timestamp: "bad" }] }]) {
    assert.throws(() => parseBackup(JSON.stringify({ ...good, ...patch })));
  }
  assert.throws(() => parseEntry({ ...entry, rawInputs: { ...entry.rawInputs, photos: { side: "../forma.db" } } }));
});
