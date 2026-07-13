# GymTracker

The display and logging half of a two-part workout system. The other half is a
Claude skill called `workout-plan-generator`, which writes the weekly plan and
reads back what you actually did.

```
Claude skill  ──── Plan JSON ────►  this app   (import, then log your sets)
     ▲                                  │
     └──────────── Log JSON ────────────┘       (export, paste back to Claude)
```

Single user, local only. No accounts, no backend, no sync. Nothing leaves the
phone unless you explicitly export it.

## Running it

```sh
npm install
npx expo start
```

Built against Expo SDK 57 / React Native 0.86. Android is the target platform;
iOS is not scoped yet.

```sh
npm test          # 44 tests over the schema, day mapping, prefill and export
npx tsc --noEmit  # typecheck
npm run lint
```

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

**This Week** opens to whatever day it actually is — the week is Mon/Tue/Wed/Fri/Sat
with Thursday and Sunday as rest, so Wednesday opens Day 3. There's no counter to
advance. Skipping a session doesn't slide the week: Day 2 just stays unlogged,
which is the truth, and the plan generator knows how to read that.

Tap an exercise to expand it. Its set rows are already filled in with the weight
and reps the plan asked for, so **a set that went as planned is one tap on the
check.** If you go heavier or lighter than the plan, the rows below re-fill with
what you *actually* just lifted — your real working weight becomes the baseline
for the rest of the exercise, while the plan's target stays above as a reference.

Also on each card: a completed toggle, a difficulty picker, a knee-pain toggle,
and a notes field. Long-press a logged set's check to delete that set.

The diagram, the plain-English "how to spot this machine in a gym" description,
and the YouTube link live behind **+ How to spot it**, collapsed by default —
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
actually logged. Read-only. "Make this the active week" switches This Week back
to it if you need to backfill.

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
          "kneeCaution": false,
          "notes": ""
        }
      ]
    }
  ]
}
```

Always exactly 5 days, numbered 1–5. `targetWeightKg` may be `null` for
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
          "kneePain": false,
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

The 27 movement patterns in `src/data/movement-library.json` are a fixed set. The
skill may only reference a `patternId` from that list, and the app bundles one
line-art diagram per pattern (`src/components/diagrams/`), authored as themable
SVG so they follow light and dark. Nothing is fetched over the network.

Adding a pattern means updating **both** the library JSON and the diagram map — a
test fails if the two ever drift apart.

## Design

Material 3, seeded from cobalt `#2563EB`, which generates the whole tonal palette
for both light and dark. The app follows your system theme. `tertiary` is
overridden to amber and used only for knee caution, so it can't be confused with
`error` (a failed set) or `primary` (a logged one).

Numbers are entered with steppers rather than the keyboard, because the soft
keyboard covers the very rows you're editing. The number is still tappable if you
need to type an odd value.

## Layout

```
src/
  app/           three tabs: index (This Week), history, import
  components/    exercise card, day selector, chip, stepper
    diagrams/    27 SVG movement diagrams
  data/          the movement library
  schema/        zod schemas — the contract with the Claude skill
  store/         AsyncStorage persistence, day mapping, prefill + export logic
  theme/         MD3 tokens
```
