# GymTracker

A gym tracker with a coach attached.

Most workout apps make you decide what to train, then diligently record it. This
one splits those jobs in half and gives each to whoever is better at it. A Claude
skill decides what you should do. This app shows you, records what you actually
did, and hands the truth back.

```
   Claude  ──────── Plan ────────►  GymTracker
  (decides)                        (shows, records)
     ▲                                   │
     └──────────────── Log ──────────────┘
```

Claude writes the week. You take the app to the gym. It opens on the first
session you haven't finished yet. Every set is pre-filled with what you were told
to lift, so a set that went to plan is **one tap**. Go heavier and it notices —
the rest of the exercise re-baselines to what you *actually* lifted. At the end
of the week you hand the log back, Claude sees you found the lateral raises easy
and left a note about your shoulder, and next week's plan reflects both.

**The app is deliberately stupid.** It never decides what you should train, never
suggests a weight, never nudges you. It has no accounts, no cloud, no streaks, no
badges, and no analytics. It is a very good notepad that happens to know what
your coach said.

## Why it's built this way

Everything follows from one number: **taps to log a set.** That's the metric this
app lives or dies on, because it's what you're doing when you're tired, mid-set,
and want to be doing literally anything else.

So the plan's target pre-fills every row (one tap when things go to plan). The
diagram, the form cues and the video link sit behind a collapsed drawer, because
after week two you don't read them and they shouldn't cost you a scroll. Numbers
are entered with steppers rather than the keyboard, because the soft keyboard
covers the very rows you're editing. Where a pretty choice and a fast choice
conflicted, the fast one won.

## Running it

```sh
npm install
npx expo start
```

Expo SDK 57 / React Native 0.86. **Expo Go will not work** — it only supports SDK
54, so you need a development build (see below).

```sh
npm test          # 98 tests: schema, day mapping, prefill rule, export, library
npx tsc --noEmit  # typecheck
npm run lint
```

Android is the target platform today; iOS isn't scoped yet.

## Getting it on your phone

Expo Go is out (it's stuck on SDK 54), so you need a build. Two kinds, for two
different jobs:

**Development build** — for iterating. The APK is a shell; the JavaScript is
served live from your laptop, so changes hot-reload in seconds.

```sh
eas build --profile development --platform android   # once
npx expo start                                       # every session
```

**Preview build** — for actually training. The JavaScript is compiled *into* the
APK, so it runs standalone with no laptop, no server and no signal. This is the
one you take to a gym.

```sh
eas build --profile preview --platform android
```

Two things that will bite you, both learned the hard way:

- **EAS builds from git, not your working tree.** Uncommitted changes are
  invisible to it. A dirty tree means EAS cheerfully builds the last commit and
  you spend half an hour wondering why your app didn't change.
- **The lockfile must resolve on Linux.** Generated on macOS it omits
  `@emnapi/*`, which Linux needs via the wasm fallback, and `npm ci` on EAS then
  refuses to install. If a build dies in "Install dependencies", regenerate with
  `npm install --os=linux --cpu=x64 --include=optional`.

## The other documents

- **`CONTEXT.md`** — the domain glossary. The shared language between the app and
  the skill.
- **`RELEASES.md`** — what shipped, one line each.
- **`docs/known-issues.md`** — what's known to be wrong right now.
- **`docs/`** — plans for work not yet built. A doc lives here only until the
  thing exists; then it becomes a line in `RELEASES.md` and the doc is deleted.

## Importing a plan

Ask Claude for the week's plan. It replies with a JSON block. Then, in the app:

1. Open the **Import** tab.
2. **Paste from clipboard**, or **Pick a file** if you saved the JSON to disk.
3. Hit **Import plan**.

The plan is validated before it's accepted. If it doesn't match the schema you
get the exact field path and what's wrong with it (`days.0.exercises.2.targetSets
— expected number, received string`) rather than a crash or a blank screen. A
`patternId` that isn't in the bundled movement library is rejected too, since the
app would have no diagram to show for it.

On success you land on **This Week**, on the new week.

## Logging a session

**This Week** opens on the first day you haven't finished — positional, not
calendar-based. The app doesn't know or care what weekday it is; Claude decides
how many days the week has and what each one is, and the app tracks completion
against that. Train on your own schedule and it follows you. Skip a session
entirely and the week doesn't slide: that day just stays unlogged, which is the
truth, and the plan generator knows how to read it.

Tap an exercise to expand it. Its set rows are already filled in with the weight
and reps the plan asked for, so **a set that went as planned is one tap on the
check.** If you go heavier or lighter than the plan, the rows below re-fill with
what you *actually* just lifted — your real working weight becomes the baseline
for the rest of the exercise, while the plan's target stays above as a reference.

Also on each card: a completed toggle, a difficulty picker and a notes field. A
dedicated ✕ button next to a set removes it.

The diagram, the plain-English "how to spot this machine in a gym" description,
and the YouTube link live behind **+ How to do it**, collapsed by default —
you'll stop needing them after a couple of weeks, and they shouldn't sit between
you and the set rows.

Everything saves as you go. There is no save button, and closing the app won't
lose a set.

## Exporting the log

**Export** in the This Week header, any time — a partial week is fine.

- **Copy JSON** puts it on the clipboard to paste straight into Claude.
- **Share file** writes `workout-log-week-N.json` and opens the share sheet.

Paste it back to Claude and ask for next week. Days you skipped are omitted from
the export rather than sent as empty, because the skill reads a missing day as
"skipped" and an empty day as "showed up and did nothing".

## History

Past weeks, newest first. Expand one to see that week's plan next to what you
actually logged. **Make active** switches This Week back to it if you need to
backfill; **Delete** drops it, behind a confirmation.

## The schema contract

This is the interface with the Claude skill, and it has to match exactly. It's
enforced by zod in `src/schema/index.ts`.

**Plan JSON** — what you import:

```json
{
  "week": 3,
  "phase": "build",
  "generatedAt": "2026-07-27",
  "coachNotes": "Knee felt fine last week, so leg press goes up 5kg.",
  "days": [
    {
      "dayNumber": 1,
      "label": "Shoulders & Traps",
      "exercises": [
        {
          "patternId": "lateral_raise",
          "targetSets": 3,
          "targetReps": "12-15",
          "targetWeightKg": 5,
          "restSeconds": 60,
          "notes": ""
        }
      ]
    }
  ]
}
```

Any number of days, numbered 1 through N with no gaps or duplicates — the schema
rejects a week that skips a number. `targetWeightKg` may be `null` for
bodyweight and cardio work. `targetReps` is a string, so `"12-15"`, `"10"` and
`"45s"` are all valid — the app prefills the last number it finds.

**Log JSON** — what you export:

```json
{
  "week": 3,
  "loggedAt": "2026-08-02",
  "bodyweightKg": 90.2,
  "days": [
    {
      "dayNumber": 1,
      "exercises": [
        {
          "patternId": "lateral_raise",
          "setsLogged": [{ "weightKg": 5, "reps": 13 }],
          "completed": true,
          "difficulty": "moderate",
          "notes": ""
        }
      ]
    }
  ],
  "generalNotes": ""
}
```

`difficulty` is one of `"easy" | "moderate" | "hard" | "couldn't complete"`.
Days and exercises may be partial.

## Movement library

The 72 movement patterns in `src/data/movement-library.json` are a fixed set. The
skill may only reference a `patternId` from that list, and the app bundles one
line-art diagram per pattern (`src/components/diagrams/`), authored as themable
SVG so they follow light and dark. Nothing is fetched over the network.

Adding a pattern means updating **both** the library JSON and the diagram map — a
test fails if the two ever drift apart.

## Design

Material 3, seeded from cobalt `#2563EB`, which generates the whole tonal palette
for both light and dark. The app follows your system theme. `tertiary` is
overridden to amber and reserved for advisory warnings, so it can't be confused
with `error` (something is wrong) or `primary` (something is logged).

Numbers are entered with steppers rather than the keyboard, because the soft
keyboard covers the very rows you're editing. The number is still tappable if you
need to type an odd value.

## Layout

```
src/
  app/           three tabs: index (This Week), history, import
  components/    exercise card, day selector, error boundary
    ui/          chip, dialog, stepper
    diagrams/    72 SVG movement diagrams
  data/          the movement library and the gym's equipment profile
  schema/        zod schemas — the contract with the Claude skill
  store/         AsyncStorage persistence, day mapping, prefill logic
  lib/           log export
  theme/         MD3 tokens
```
