# workouter

An Android gym tracker for one person, built to be the view layer of a planning agent.
It shows the day's plan, records what was actually lifted in as few taps as possible, and
sends the log back. **The app decides nothing.** The plan comes from
[workouter-api](https://github.com/DinoWithCurls/workouter-api), where a tool-using LLM agent
plans each training day from the logged history, and a validator refuses any day that breaks
a rule.

```mermaid
flowchart LR
  app["workouter (this repo)<br/>shows the plan, records the log"]
  api["workouter-api<br/>store, agent, validator"]
  llm["LLM on Groq<br/>gpt-oss-120b"]
  app -- "day logs, plan requests" --> api
  api -- "planned days, job progress" --> app
  api <-- "tool calls" --> llm
```

## What it does

- **Opens on the next day to train.** Every set is pre-filled from the plan, so a set that went
  to plan is one tap. Changing a weight carries over to the sets after it.
- **Weights come from a ladder of what the gym has.** Each machine, dumbbell rack and plate
  setup is a list of real steps, so an impossible load can't be entered.
- **Logs go back on their own.** A day is sent 1.5 s after the last tap, or at once when the
  app goes to the background, and retried until the server has it. With no connection the
  phone keeps the day and sends it later.
- **Plans are requested from the app.** Plan this day (or Start week) starts a job on the
  server. The app shows its progress and the planned day when it lands. A plan can also be
  pasted as JSON (validated with Zod on the way in).
- **Swaps ("Machine busy? Swap"), off-plan exercises and notes** are recorded as data the planner reads next time.
- **Three looks, light and dark**, chosen in Settings. Colour is semantic tokens, not hex in
  components.

## Engineering choices

| choice | why |
|---|---|
| The app decides nothing | Every training rule lives in one place, the API, where the agent and the validator read it. A stale app build can't disagree with the server about what a rule means. |
| Server data lives only in TanStack Query | No copies in `useState`. The query cache is persisted, so the app opens offline on the last data it saw. |
| Parse at the edge | Every API response is parsed with Zod (`src/api/schema.ts`). Inside the app the types are trusted. The JSON examples the parse is tested against are copied from the API's `docs/examples`. |
| Pure rules, thin screens | Set editing, log building and each screen's derived state are pure functions in `src/store/`, tested without rendering. |
| Flow tests over unit mocks | Screens are tested whole, on the real store, with a fake server at the HTTP client. Queries go by role, then label, then text. |
| One device, one token | The phone enrols once with its Android ID and gets a per-device bearer token. Real sign-in is the next step before more than one person uses it. |

## Stack

- Expo 57, React Native 0.86, React 19 with the React Compiler, TypeScript (strict)
- TanStack Query (persisted), Zod, React Navigation (native tabs and stacks), Reanimated,
  `react-native-svg` (a line diagram per movement)
- NativeWind 4 / Tailwind 3, with colour resolved from `src/theme/palettes.ts`
- Jest (`jest-expo`) and React Native Testing Library: 914 tests in 60 files
- ESLint (`eslint-config-expo`). GitHub Actions runs tests, lint, typecheck and gitleaks on
  every PR; EAS builds the Android APK.

## Structure

```
App.tsx              provider tree: query client, API, theme, store, navigation
src/
  api/               HTTP client, Zod schemas for every response, query hooks, device identity
  sync/              sending day logs, requesting plans, mapping server shapes to the app's
  store/             the local store (AsyncStorage) and each screen's rules as pure functions
  screens/           Week, Logging, History, You, Settings, Paste a plan, first-run setup
  components/        ui/ primitives (sheet, dialog, wheel, stepper, themed text),
                     logging/, week/, planning/, diagrams/ (SVG per movement)
  schema/            the Plan and Log document schemas: paste format and exported log
  data/              bundled reference data: gym profile (weight ladders), movement library
  theme/             palettes, look tokens, the look provider
  navigation/        tabs, stacks and the slide transition
  test/              test helpers: app harness, render with providers, native module fakes
modules/device-id/   a local Expo module (Kotlin) that reads the phone's ANDROID_ID
```

## Run it

Requires Node 20+ and an Android phone or emulator with a development build.

```sh
npm ci
npm start            # Expo dev server for the dev client
npm run android      # build and install a dev client
npm test             # Jest
npm run lint
npm run typecheck
```

`EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_APP_KEY` are read at build time, from `.env.local`
locally and from EAS environment variables in EAS builds. Every `EXPO_PUBLIC_` value is
compiled into the APK, so the app key is **not a secret**: anyone with the APK can read it.
It enrols one phone. Once a phone holds a token the server enrols no other device. With both
the key and the phone's Android ID the app sends `Authorization: Bearer <key>:<id>`.

Before the first commit, `brew install pre-commit && pre-commit install`. The hook runs
gitleaks on what is staged, and CI's `secrets` job scans the whole history.

## Status

Used for every training day by one person, against the API on a small cloud VM. Planned
next: real sign-in (so the app key stops mattering), and talking to the planner in the app.
