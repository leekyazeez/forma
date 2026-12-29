import type { Method, Sex } from "../src/index.ts";
import type { FieldKey } from "./measurements.ts";

export type Guide = {
  siteKey: string;
  title: string;
  label: string;
  tips: string[];
  imageAsset?: number; // Optional local require("./illustration.png")
  back?: boolean;
  tape?: [number, number, number]; // left edge, top, width
  pinch?: [number, number, number]; // center x, y, angle from vertical
};

export const consistency = "Use the same landmarks, posture and time of day for each reading. Stand relaxed.";
const guides = {
  height: { siteKey: "height", title: "Standing height", label: "Crown",
    tips: ["Stand barefoot against a wall with heels together.", "Look straight ahead. Place a level book on your head and measure from the floor."] },
  neck: { siteKey: "neck", title: "Neck", label: "Neck", tape: [94, 45, 22],
    tips: ["Wrap the tape just below the larynx (Adam’s apple).", "Slope the tape slightly down toward the front. Keep shoulders relaxed."] },
  maleWaist: { siteKey: "maleWaist", title: "Waist at navel", label: "Navel", tape: [82, 109, 46],
    tips: ["Center the tape over your navel, parallel to the floor.", "Relax your abdomen and read after a normal exhale."] },
  femaleWaist: { siteKey: "femaleWaist", title: "Natural waist", label: "Waist", tape: [84, 96, 42],
    tips: ["Find the narrowest visible point of your abdomen.", "Keep the tape level and read after a normal exhale."] },
  hips: { siteKey: "hips", title: "Hips", label: "Hips", back: true, tape: [74, 130, 62],
    tips: ["Stand with your feet together.", "Wrap the tape level around the widest part of your hips and buttocks."] },
  chest: { siteKey: "chest", title: "Chest", label: "Diagonal", pinch: [86, 72, -45],
    tips: ["Find the midpoint between your right nipple and the front armpit crease.", "Pinch diagonally along that line."] },
  abdomen: { siteKey: "abdomen", title: "Abdomen", label: "Vertical", pinch: [100, 110, 0],
    tips: ["Locate a point about 2 cm (roughly 1 in) to your right of the navel.", "Lift a vertical fold while keeping your abdomen relaxed."] },
  thigh: { siteKey: "thigh", title: "Thigh", label: "Vertical", pinch: [90, 165, 0],
    tips: ["Shift weight to your left leg. Find the front midline of your right thigh.", "Pinch vertically halfway between the groin crease and the top of the kneecap."] },
  triceps: { siteKey: "triceps", title: "Triceps", label: "Vertical", back: true, pinch: [147, 83, 0],
    tips: ["Let your right arm hang relaxed. Have a helper locate the back midline of your upper arm.", "Take a vertical fold halfway between shoulder and elbow."] },
  suprailiac: { siteKey: "suprailiac", title: "Suprailiac", label: "Diagonal", pinch: [84, 113, -50],
    tips: ["Find the top of your right hip bone directly below the front of the armpit.", "Pinch just above the bone, diagonally downward toward the abdomen."] },
} satisfies Record<string, Guide>;

export function guidesFor(method: Method, sex: Sex, key: FieldKey): Guide[] {
  if (method === "navy") {
    if (key === "waist") return [sex === "male" ? guides.maleWaist : guides.femaleWaist];
    if (key === "height" || key === "neck" || (key === "hips" && sex === "female")) return [guides[key]];
  }
  if (method === "jacksonPollock3" && key === "skinfoldSum") {
    return sex === "male" ? [guides.chest, guides.abdomen, guides.thigh]
      : [guides.triceps, guides.suprailiac, guides.thigh];
  }
  return [];
}
