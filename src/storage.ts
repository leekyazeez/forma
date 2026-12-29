import { createEntry, parseEntry, type EntryDraft, type MeasurementEntry } from "./entry.ts";

/** Compatible with browser localStorage and React Native AsyncStorage. */
export interface KeyValueStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
}

const key = "body-fat:measurements:v1";
// A second store using the same adapter must wait for pending writes too.
const pending = new WeakMap<KeyValueStorage, Promise<void>>();

export function createMeasurementStore(storage: KeyValueStorage) {
  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const tail = pending.get(storage) ?? Promise.resolve();
    const result = tail.then(operation);
    // Report failures to the caller while keeping the queue available for retries.
    pending.set(storage, result.then(() => undefined, () => undefined));
    return result;
  }

  async function read(): Promise<MeasurementEntry[]> {
    const text = await storage.getItem(key);
    if (text === null) return [];

    let records: unknown;
    try {
      records = JSON.parse(text);
    } catch {
      throw new Error("Stored measurements contain invalid JSON.");
    }
    if (!Array.isArray(records)) throw new Error("Stored measurements must be an array.");

    const entries = records.map(parseEntry);
    if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
      throw new Error("Stored measurements contain duplicate IDs.");
    }
    return entries;
  }

  return {
    list: () => enqueue(read),

    // Keep bulk and metadata writes in the same queue as individual saves.
    merge(incoming: MeasurementEntry[], commit: (key: string, rows: MeasurementEntry[]) => Promise<void>) {
      const validated = incoming.map(parseEntry);
      return enqueue(async () => {
        const rows = await read();
        const ids = new Set(rows.map(row => row.id));
        const before = rows.length;
        for (const row of validated) {
          if (ids.has(row.id)) continue;
          ids.add(row.id);
          rows.push(row);
        }
        await commit(key, rows);
        return { added: rows.length - before, skipped: before + validated.length - rows.length };
      });
    },

    removePhoto(id: string, slot: "front" | "side") {
      return enqueue(async () => {
        const rows = await read();
        const index = rows.findIndex(row => row.id === id);
        const entry = rows[index];
        if (!entry?.rawInputs.photos?.[slot]) throw new Error("Photo not found.");
        const { photos, ...raw } = entry.rawInputs;
        const remaining = { ...photos };
        delete remaining[slot];
        const updated = parseEntry({ ...entry, rawInputs: Object.keys(remaining).length ? { ...raw, photos: remaining } : raw });
        rows[index] = updated;
        await storage.setItem(key, JSON.stringify(rows));
        return updated;
      });
    },

    async save(draft: EntryDraft): Promise<MeasurementEntry> {
      const entry = createEntry(draft);
      return enqueue(async () => {
        const entries = await read();
        if (entries.some((existing) => existing.id === entry.id)) {
          throw new Error("A measurement with this ID already exists.");
        }
        await storage.setItem(key, JSON.stringify([...entries, entry]));
        return entry;
      });
    },

    remove(id: string): Promise<boolean> {
      return enqueue(async () => {
        const entries = await read();
        const remaining = entries.filter((entry) => entry.id !== id);
        if (remaining.length === entries.length) return false;
        await storage.setItem(key, JSON.stringify(remaining));
        return true;
      });
    },
  };
}
