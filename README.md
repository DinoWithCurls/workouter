# workouter

A React Native gym tracker. It shows a week's training plan, records what was
actually lifted, and exports the log.

The app only displays and records; it decides nothing. The plan comes from a
separate Go API with a planning agent, and arrives as JSON that is pasted or picked
in Paste a plan (You › Settings). The exported log is handed back so the next plan can build on it.

```
  planner (Go API + agent) ── Plan JSON ──►  workouter
                           ◄── Log JSON ───  (shows, records)
```

## Behaviour

- Opens on the first unfinished day; every set is pre-filled from the plan, so a set
  that went to plan is one tap. Changing a weight re-baselines the remaining rows.
- One exercise at a time in a bottom sheet with a horizontal pager.
- The weight control is a ladder of the weights the gym actually has (dumbbell,
  pin-stack, plate-loaded, bars), so an impossible load cannot be entered.
- Plans are validated on import with a Zod schema; the log export is gated on a
  difficulty rating per trained exercise.
- Local only: state lives in AsyncStorage, with no accounts, server or analytics.

## Stack

- Expo 57, React Native 0.86, React 19 (React Compiler on), TypeScript (strict)
- NativeWind 4 / Tailwind 3, with colour as semantic tokens resolved from
  `src/theme/palettes.ts` (three looks x light/dark), chosen in Settings
- React Navigation with native bottom tabs and native stacks, `@gorhom/bottom-sheet`, Reanimated,
  Gesture Handler, `react-native-svg` (line-art diagram per movement)
- Zod for plan/log validation; AsyncStorage for persistence
- Jest (`jest-expo`) and React Native Testing Library; ESLint (`eslint-config-expo`)

## Structure

```
App.tsx                 provider tree, splash gating
src/
  components/           day selector, exercise sheet, hero card, error boundary,
                        ui/ primitives (rack panel, rung ladder, pill, dialog,
                        page header, segmented control),
                        diagrams/ (SVG per movement)
  data/                 bundled reference data: gym profile (implements and weight
                        ladders) and movement library; the only entry is data/index.ts
  lib/                  log export (clipboard, share sheet) and file reading
  navigation/           root stack, bottom tabs and the JS slide transition
  schema/               Zod Plan and Log schemas, tolerant paste parsing
  screens/              Week, History, You, Settings, Paste a plan (import.tsx)
  store/                StoreProvider (persistence), log building and export,
                        set-editing rules as pure functions, draft remapping
  theme/                palettes, look tokens (fonts, corners, sizes) and the look
                        provider
```

The state and action contexts are split so components that only dispatch do not
re-render on every stepper tap. Set-editing rules and log building are pure modules
tested without rendering.

## Run, test, build

Requires Node 20+.

```
npm ci
npm start               # Expo dev server (needs a dev client build; expo-dev-client is installed)
npm run android         # or: npm run ios
npm test                # Jest
npm run lint            # expo lint
npm run typecheck       # tsc --noEmit
```

CI (`.github/workflows/ci.yml`) runs tests, lint and typecheck on pull requests to
`main` and `dev/**`. On merge to `main`, `eas-build.yml` submits an Android preview
APK build to EAS (`eas.json` profiles: `development`, `preview`, `production`); it
needs an `EXPO_TOKEN` repository secret.
