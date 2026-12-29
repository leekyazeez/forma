import { record, ValidationError } from "./validation.ts";

export const slots = ["front", "side"] as const;
export type Slot = typeof slots[number];
export type Photos = Readonly<Partial<Record<Slot, string>>>;

// Only generated basenames may be resolved under the private directory.
export const photoName = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:jpe?g|png|webp|heic|heif|gif|avif|img)$/i;

export function parsePhotos(value: unknown): Photos {
  const raw = record(value, "Photos");
  const photos: Partial<Record<Slot, string>> = {};
  for (const [key, name] of Object.entries(raw)) {
    if ((key !== "front" && key !== "side") || typeof name !== "string" || !photoName.test(name)) {
      throw new ValidationError("Invalid progress photo reference.");
    }
    photos[key] = name;
  }
  return Object.freeze(photos);
}
