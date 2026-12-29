# Working on Forma

## Project layout

- `app/_layout.tsx` sets up Expo Router tabs, the local data provider, fonts and navigation insets.
- `app/index.tsx` is Home (the default dashboard). `app/nutrition.tsx` is Nutrition. `app/log.tsx` handles measurement entry. `app/history.tsx` holds saved entries, deletion and settings.
- `app/insights.tsx` hosts Trends and Compare. `mobile/Compare.tsx` compares readings and `app/compare.tsx` redirects legacy links. `mobile/insights.ts` prepares independent metric series and period averages. `src/progress.ts` computes composition, chronological differences and goal progress. `mobile/Goals.tsx` edits targets stored in SQLite preferences. Optional weight and checklist answers live inside `rawInputs`.
- `mobile/ui.tsx`, `theme.ts`, `icons.ts` and `Landscape.tsx` provide shared React Native styles, controls and artwork.
- `mobile/tracker.tsx` owns shared state. `mobile/storage.ts` adapts Expo SQLite to the existing store and persists preferences. `mobile/measurements.ts` maps form fields, units and validation messages.
- `mobile/trends.ts` prepares one chart column per method. `mobile/TrendPanel.tsx` draws those series with React Native Chart Kit.
- `mobile/Photos.tsx` and `mobile/photoFiles.ts` manage native photos. Only generated basenames go in `rawInputs.photos`. Never import or export photo references. Keep the iOS Documents backup exclusion in `plugins/private-storage.cjs` and Android backup disabled.
- `mobile/DataBackup.tsx` opens the native pickers and share sheet. `mobile/backup.ts` validates versioned JSON and exports CSV. Restore skips existing IDs and commits both SQLite rows together.
- `src/index.ts` exports the public TypeScript API.
- `src/methods/` contains one pure calculator and parser per method. Register each method in `registry.ts` using the shared contract in `defineMethod.ts`.
- `src/units.ts` handles conversions. `src/validation.ts` contains common input checks.
- `src/entry.ts` defines the entry schema, construction and parsing.
- `src/history.ts` groups entries and computes daily ranges.
- `src/storage.ts` handles versioned local persistence.
- `tests/` contains the Node unit and SQLite tests. `e2e/` exercises Expo web with Playwright.
- `dist/`, `web-build/` and `native-build/` are generated output.

## Checks

Use Node.js 22.18+ on the 22.x line or 24.3+ on 24.x and run `npm ci` once.

- Run `npm start` to open the Expo SDK 58 development server. Use `npm run ios`, `npm run android` or `npm run web` for a specific target.
- Run `npm test`, `npm run typecheck` and `npm run build` before handing off changes. The build emits core ESM and declarations. Use explicit relative `.ts` or `.tsx` imports.
- For UI changes, run `npm run test:e2e`. Install Chromium once with `npx playwright install chromium` or set `CHROMIUM_PATH` to a local Chromium executable. This test starts its own server on port 4321.
- Check production bundles with `npm run export:native` and `npm run export:web`. Native exports contain JavaScript bytecode and assets. Building installable apps requires platform build tools.

## Measurement rules

- **Never mix methods on one trend line.** Use `groupByMethod` and keep each method separate. Never average or blend estimates across methods. A daily min–max range is a comparison only and requires at least two distinct methods.
- Keep formula math in metric units. Preserve the original values and units in `rawInputs`. Never round a saved percentage or silently recalculate a historical reading.
- Use the core registry and validators for previews and saves. Keep formulas out of screens. SQLite stores normalized metric inputs alongside the original entries. The dashboard uses the device's local day for comparisons.
- Keep entry fields limited to `id`, `timestamp`, `method`, `bodyFatPercentage` and `rawInputs`. Plan a storage migration before changing persisted fields or method IDs.
- Keep calculations offline and deterministic. When a formula changes, check independent male and female reference cases within 0.2 percentage points and add tests for invalid inputs.

## Appearance and photo comparison

- All new UI components must read colors from `useTheme()` instead of hardcoding hex values. Define semantic tokens in `mobile/theme.ts` for both light and dark. Use `themedStyles` for static styles and choose the sheet with the resolved mode.
- `mobile/PhotoCompareSlider.tsx` clips the earlier photo over the later one. Keep both images at the full frame size and restore page scrolling when a drag ends or is interrupted.

## Daily check-ins

- Keep workouts, local date keys, freeze credits and goal settings in the separate on-device workouts.db. Use mobile/fitnessStore.ts for atomic writes and mobile/streaks.ts for calendar math. Weeks start Monday. Never include check-ins in measurement backups.
- Keep dailyCheckInNotificationId separate from the weekly reminder. Reuse the single notification handler and reminders channel in mobile/notifications.ts.

## Nutrition

- Keep food and target data in nutrition.db, separate from measurement backups. The local dateKey identifies the logged day even for backdated meals. Never rederive meal totals from a live custom food.
- mobile/nutrition.ts owns TDEE, per-serving scaling, daily totals and target overrides. mobile/nutritionStore.ts snapshots rounded totals and exact serving values together. Unknown macros remain null.

## Screen layout

- Keep the floating tabs in Home, Insights, Log, Nutrition, History order. Use ScreenContainer for tab clearance, GlassCard, SegmentedPill and PillButton from mobile/ui.tsx, and TopHeader, ProgressRing and Sparkline from mobile/Visuals.tsx.
- Home shows the last reading per day for the primary method. Insights uses the selected metric only. Sum food calories by saved local date before averaging logged days.

## Rewards

- Keep unlock dates in awards.db, separate from measurement backups. Calculate XP from retained activity and permanent badge unlocks in mobile/awardsConfig.ts. Compare records and baselines only within one method.
- Use PressableScale for tactile buttons. Trigger rewards after successful saves and keep visual feedback inside the privacy gate.

## User profile and timed photos

- Keep user_profile separate from measurement rows and backup exports. Use mobile/profile.ts for metric defaults, display conversion and patching only the fields used by the current method.
- Keep camera sessions inside PrivateModal. Cancel countdowns on background, close or unmount. Adopt only session-owned camera drafts, preserve them on failed saves and keep only basenames in measurement rows.

## Onboarding

- Keep Setup Guide and App Tour inside the privacy gate in mobile/Onboarding.tsx. The Home menu and History settings share replay controls. /settings redirects to History.
- Read completion flags from device settings after SQLite loads. Replaying either guide must preserve existing records and never request permissions automatically.
