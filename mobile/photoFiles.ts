import { Platform } from "react-native";
import { File, Directory, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { slots, photoName, type Photos, type Slot } from "../src/photos.ts";
import type { MeasurementEntry } from "../src/index.ts";

const folder = () => new Directory(Paths.document, "progress-photos");
export const photoURI = (name: string) => new File(folder(), name).uri;

// Only camera files created in this session can be adopted as a draft.
const captures = new Map<string,string>();
export async function storeCapture(uri:string) {
  try {
    const name = (await persistPhotos({front:uri})).front!;
    const path = photoURI(name);
    captures.set(path,name);
    return path;
  } finally { discardCache(uri); }
}
export function discardDraft(uri:string) {
  const name = captures.get(uri);
  if (!name) return discardCache(uri);
  captures.delete(uri);
  deletePhotos({front:name});
}
export function finishDrafts(drafts:Photos) {
  for (const uri of Object.values(drafts)) captures.delete(uri);
}
// On failure the camera originals must remain available for retry.
export function rollbackPhotos(photos:Photos) {
  const keep = new Set(captures.values());
  return deletePhotos(Object.fromEntries(Object.entries(photos).filter(([,name]) => !keep.has(name))));
}

export function discardCache(uri: string) {
  try {
    const file = new File(uri);
    if (file.uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/") && file.exists) file.delete();
  } catch { /* The OS may already have reclaimed this picker copy. */ }
}

export function deletePhotos(photos: Photos = {}) {
  let ok = true;
  for (const name of Object.values(photos)) {
    if (!photoName.test(name)) continue;
    try {
      const file = new File(folder(), name);
      if (file.exists) file.delete();
    } catch { ok = false; }
  }
  return ok;
}

export async function persistPhotos(drafts: Photos) {
  const saved: Partial<Record<Slot, string>> = {};
  try {
    const dir = folder();
    dir.create({ idempotent: true });
    for (const slot of slots) {
      const uri = drafts[slot];
      if (!uri) continue;
      const source = new File(uri);
      const existing = captures.get(uri);
      if (existing && source.exists) {
        saved[slot] = existing;
        continue;
      }
      const candidate = randomUUID() + source.extension.toLowerCase();
      const name = photoName.test(candidate) ? candidate : randomUUID() + ".img";
      saved[slot] = name;
      await source.copy(new File(dir, name));
    }
    return saved;
  } catch (error) {
    rollbackPhotos(saved);
    throw error;
  }
}

// Recover interrupted saves/deletes only after SQLite has validated every row.
export function cleanOrphans(entries: MeasurementEntry[]) {
  if (Platform.OS === "web") return;
  const used = new Set(entries.flatMap(entry => Object.values(entry.rawInputs.photos ?? {})));
  try {
    const dir = folder();
    if (dir.exists) for (const file of dir.list()) {
      if (file instanceof File && photoName.test(file.name) && !used.has(file.name)) file.delete();
    }
  } catch { /* Retry on the next launch. */ }
}
