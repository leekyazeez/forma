# Forma

Forma is an offline body fat tracker for iOS and Android, built with Expo SDK 58, Expo Router, TypeScript and Expo SQLite. Measurements stay on the device. The calculation core in `src/` is independent of React Native.

## Run the app

Use Node 22.18+ on 22.x or Node 24.3+ on 24.x. Run `npm ci` and then `npm start`. Open the project with a compatible Expo Go client or a development build. To launch directly on an Android device or emulator, use `npm run android`. Use `npm run ios` on a Mac with the iOS Simulator. For a browser, use `npm run web`.

- **Dashboard** shows the latest estimate for the primary method. By default this is U.S. Navy. The range badge shows the most recent day with two or more methods in the device time zone. Tap method chips to hide or restore a series, or tap the time period to narrow the dates.
- **Log** changes the required inputs based on method and sex. Choose metric or imperial units. The live estimate uses the same core as the saved result. Skinfold sums always use millimeters.
- **History** lists readings newest first. Change the primary method or display units, or confirm deletion of an individual entry. Display units apply to the log form too.

The app uses `forma.db`. The `tracker_state` table holds the versioned entry list and preferences on separate rows. Each update writes the original readings and metric inputs indexed by ID together. The app preserves historical estimates and uses full precision for storage. SQLite is local and unencrypted. Clearing the app's storage deletes the records. Browser data is separate from mobile data and belongs to the current origin.

## Private photos and backup

Use a native build of Forma for these features. Run `npx expo run:android` or, on macOS, `npx expo run:ios` with the appropriate native toolchain. Expo Go does not apply the app’s native backup exclusions. The web preview does not offer phone storage or sharing.

- Open **Log → Attach Photos** to choose a front or side image or take one. Saving copies each image into the app’s private Documents folder. Tap a History thumbnail to view or remove the photo. Deleting the reading deletes its copies. Compare shows matching views together.
- **History → Data & Backup** opens the native share sheet for CSV or JSON. Choose a local destination to keep the export on your phone. Both formats omit photos and filenames. CSV uses metric masses and a score from 0 to 3, with a blank for an unanswered checklist.
- Importing a Forma JSON backup restores goals and preferences and adds readings with new IDs. Duplicate IDs keep the current reading and its photos. Imported readings preserve their saved percentages.
- Forma does not upload photos. Android app backup is disabled and iOS Documents are marked for exclusion from backup. Your original library items and files you share are subject to their own apps’ sync settings. Exports are unencrypted. Removing the app can permanently erase private photos.

## Run the checks

Unit tests run directly from TypeScript using Node's built-in test runner. The browser test starts Expo locally and uses a fresh mobile-sized Chromium session.

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
npm run export:native
npm run export:web
```

Set `CHROMIUM_PATH` to an installed Chromium binary to skip the browser installation. Native exports write both iOS and Android Hermes bundles to `native-build/`. The web export in `web-build/` needs a secure origin or localhost, WebAssembly support and a fallback to `index.html` for application routes.

## Core API

`npm run build` writes the core JavaScript modules and TypeScript declarations to `dist/`. Import from `./src/index.ts` when using the source directly. The following standalone example uses browser storage. The Expo application uses the adapter in `mobile/storage.ts`.

### Record and compare

```ts
import {
  calculateBodyFat, createMeasurementStore, getDailyRanges, groupByMethod,
  validateInputs, type EntryDraft,
} from "body-fat-core";

// Run in a browser client, or pass the app's AsyncStorage instance on mobile.
const store = createMeasurementStore(localStorage);
const tape = {
  id: "tape-1",
  timestamp: "2026-04-10T09:00:00-04:00",
  method: "navy",
  rawInputs: { sex: "male", heightCm: 180, waistCm: 90, neckCm: 40 },
} as const satisfies EntryDraft;

const error = validateInputs(tape.method, tape.rawInputs);
if (error) throw new Error(error);
const saved = await store.save(tape);
await store.save({
  id: "bmi-1",
  timestamp: "2026-04-10T09:05:00-04:00",
  method: "deurenberg",
  rawInputs: { sex: "male", heightCm: 180, weightKg: 81, age: 30 },
});

const entries = await store.list();
const navySeries = groupByMethod(entries).navy;
const comparisons = getDailyRanges(entries, "America/New_York");
// April 10 has a minimum of about 18.46% and a maximum of 20.70%.
const currentEstimate = calculateBodyFat(saved);
```

`groupByMethod` preserves input order within each method. **Never mix methods on one trend line.** `getDailyRanges` returns sorted `{ day, min, max }` records for calendar days with two or more distinct methods. Every reading on a qualifying day contributes to the bounds. The default time zone is UTC. Pass the user's IANA time zone for local days.

## Inputs and formulas

Use `sex: "male"` or `sex: "female"` for the equation coefficients. Values must be positive finite numbers. Use one unit system per entry. Formula results keep full precision and must lie strictly between 0 and 100 percent.

| Method ID | Metric fields in addition to sex | Accepted alternatives |
| --- | --- | --- |
| `navy` | `heightCm`, `neckCm`, `waistCm`, plus `hipsCm` for females | Use `heightIn`, `neckIn`, `waistIn` and, for females, `hipsIn` |
| `deurenberg` | `heightCm`, `weightKg`, `age` | Use `heightIn`, `weightLb`, `age` |
| `jacksonPollock3` | `skinfoldSumMm`, `age` | Supply the sum in millimeters |

- **U.S. Navy tape** uses the direct base-10 logarithmic percentage equations. The original inch intercepts of +36.76 and −78.387 are adjusted for centimeters. Waist must exceed neck for both sexes. Measure male waist at the navel, female waist at the natural waist and hips at their widest point.
- **Deurenberg** uses the [adult BMI equation](https://doi.org/10.1079/BJN19910073) with age in whole years from 16. It calculates BMI in kg/m² and uses `1.2 × BMI + 0.23 × age − 10.8 × male − 5.4`, where male is 1 for males and 0 for females.
- **Jackson–Pollock 3-site** uses the sex-specific body density equations and the Siri conversion `495 / density − 450`. Sum chest, abdomen and thigh for [men](https://doi.org/10.1079/BJN19780152) or triceps, suprailiac and thigh for [women](https://pubmed.ncbi.nlm.nih.gov/7402053/). Use whole years from 18. The calculator rejects sums beyond the turning point of each quadratic, where a larger sum would predict lower body fat.

Use `methodRegistry.navy.calculate(inputs)` for a single method or `calculateBodyFat({ method, rawInputs })` for dispatch. `validateInputs(method, rawInputs)` returns the first error message or `null`. Calculators and entry constructors throw `ValidationError` on invalid input. Conversion helpers are `inchesToCm`, `cmToInches`, `poundsToKg`, `kgToPounds`, `inchesToMm` and `mmToInches`.

## Entries and persistence

Each `MeasurementEntry` contains exactly `{ id, timestamp, method, bodyFatPercentage, rawInputs }`. Supply a unique nonblank ID and an ISO timestamp with seconds and an explicit offset or `Z`. `createEntry(draft)` computes the percentage and takes a frozen copy of the original inputs, including imperial values. `parseEntry(value)` validates a stored record and preserves its historical percentage. Use `calculateBodyFat(entry)` to recompute without modifying history.

`createMeasurementStore(adapter)` accepts synchronous or asynchronous `getItem` and `setItem`. It stores a JSON array at `body-fat:measurements:v1`. The async API includes `save(draft)`, `list()` and `remove(id)`. Save rejects duplicate IDs. Any read or write encountering malformed data fails without replacing it.

Use one adapter object per storage area. Calls sharing that object queue in order within one JavaScript runtime. Independent tabs or processes need coordination by the host app. The adapter determines durability and privacy. Browser local storage contains unencrypted measurements.

## Daily Check-In

Tap **Check In Workout** or **Log Rest Day** on the Dashboard. Tags are optional. Open **Calendar** to set a goal of 1–7 workouts per Monday–Sunday week, review older months, or correct today and the previous seven days. Both workouts and planned rest days keep the daily streak alive. The current day and week stay open until they finish.

Select a single missed day after a logged day to use a freeze. You can bridge yesterday before logging today. A freeze protects your daily streak without counting toward the weekly goal. Correcting a frozen day returns the freeze. You start with one, earn one for each four consecutive qualifying weeks, and can hold three. Changing the goal recalculates weekly streaks from saved check-ins. Already rewarded weeks cannot pay out again.

Check-ins and freeze credits stay on this device and are excluded from measurement backups. Removing the app can erase them. The optional daily check-in notification under History is independent of the weekly measurement reminder.

## Nutrition

Open **Nutrition** or tap **Today's Calories** on the Dashboard. Use **Targets** to calculate an adult estimate or set daily values manually. The calculator starts with the latest measurement containing a weight. Tap **Use measurement** to refresh an existing plan. The daily target stays as saved until you change it. Enter body fat to use Katch-McArdle, or leave it blank and enter height, age and sex for Mifflin-St Jeor. The calculator applies an activity multiplier and a goal adjustment of −400, 0 or +300 kcal. Its suggested minimums are 1,200 kcal for women and 1,500 kcal for men. These are estimates, not individualized medical guidance. Manual overrides replace recommendations. Blank macro targets use 30% protein, 40% carbohydrates and 30% fat.

In **Quick Add**, enter values per serving, then choose how many servings you ate. You can save foods to Favorites or reuse a recent meal. Editing a saved food leaves older meals unchanged. Deleting it leaves it in Recent while its logged meals remain. Missing macros are excluded from totals. Tap the date to jump to a local calendar day.

Nutrition stays in a separate SQLite database on this device. Measurement exports exclude food logs, saved foods and nutrition targets. Keep the app installed when updating.
