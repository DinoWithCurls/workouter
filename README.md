# workouter

An Android app for logging gym sessions. It shows the day's plan, records each set (one tap when a set went as
planned), and sends the log to [workouter-api](https://github.com/DinoWithCurls/workouter-api), where a language
model plans the next day from it. I built it to log my own training.

```mermaid
flowchart LR
  app["workouter<br/>(this app)"] -- "logged sets, plan requests" --> api["workouter-api"]
  api -- "the planned day" --> app
  api <-- "tool calls" --> llm["gpt-oss-120b on Groq"]
```

<p>
  <img src="docs/week.png" width="270" alt="The week: six training days, Day 1's exercises with their loads and sets logged so far">
  <img src="docs/logging.png" width="270" alt="Logging a cable crossover: three sets logged, the weight and rep wheels, and the next-set button">
</p>

Setting up and getting Day 1 planned (the model took 2 seconds here):

https://github.com/user-attachments/assets/6ea30d71-fc9e-4fac-a3c7-ae305b30ca25

Logging three sets, with the weight raised after the first:

https://github.com/user-attachments/assets/051dd15d-d91c-4141-8c23-b12b7c021e07

## Using it

The app opens on the next day to train. Each exercise has its sets filled in from the plan, so a set that went
to plan is one tap. Changing the weight carries over to the sets after it.

Weights are picked from what the gym has: the steps on each machine's weight stack, the dumbbells on the rack,
plate combinations on a bar. A weight the equipment doesn't have can't be entered.

When a machine is taken, "Machine busy? Swap" picks another exercise for that slot, and the swap is saved with
the log so the planner knows. A day is sent 1.5 seconds after the last tap, or straight away when the app goes to
the background, and retried until the server has it. "Plan this day" asks the server for the next day and shows
progress while the model works.

The app holds no training rules. They live in the API, so an old build can't disagree with the server about
what a rule means.

## Running it locally

Requires Node 20+ and an Android phone or emulator.

```sh
npm ci
npm run android      # build and install a development build
npm start            # Metro, for the development build
npm test             # Jest, 914 tests
npm run lint
npm run typecheck
```

Builds read `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_APP_KEY` from `.env.local`, or from EAS environment variables
for EAS builds. Anything prefixed `EXPO_PUBLIC_` is compiled into the APK, so the app key isn't a secret: the
server uses it with the phone's Android ID to enroll one phone, and enrolls no other once one is.

`brew install pre-commit && pre-commit install` adds a gitleaks hook before commits.

## How it's built

Expo 57 and React Native 0.86, in TypeScript. Server data lives in TanStack Query, and the cache is persisted so
the app opens without signal on what it last saw. Every API response is parsed with Zod in `src/api/schema.ts`;
the JSON it's tested against is a copy of the API's `docs/examples`.

Each screen's logic is plain functions in `src/store/`, tested without rendering. The screen tests in
`src/screens/__tests__/` render the whole app against a fake server and find elements by role and label.

```
src/
  api/          HTTP client, response schemas, query hooks, device identity
  sync/         sending logs, requesting plans, converting server data
  store/        local storage and each screen's logic
  screens/      Week, Logging, History, You, Settings, Paste a plan, first-run setup
  components/   shared UI, the logging sheets, an SVG diagram per exercise
  schema/       the plan and log formats used for paste and export
  data/         the gym's equipment and the exercise library, bundled
  theme/        three colour themes, light and dark
  test/         test helpers
modules/device-id/   a small Kotlin module that reads the Android ID
```

## Limitations

Android only, one user. Sign-in is a shared key plus the phone's ID; real accounts come before a second user.
The rest timer counts from the last logged set, which doesn't match logging several sets at once, and needs
rethinking.
