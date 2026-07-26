# Known issues

Live, verified issues only. The old `BUGS.md` catalogue (2026-07-20) is gone —
most of it was fixed since (store context split, positional day model, N-day
plans, error boundary, debounced import, arm64-only APK). Vocabulary/model notes
live in `CONTEXT.md`; the AI-era model questions live in `docs/ai-connection.md`.

## ✅ MUST-FIX list — all four closed on `feat/ui-redesign` (2026-07-26)

His call: these rode on this branch rather than getting branches of their own.
All four are now fixed. Kept here, struck through, until the branch merges — then
this section goes.

- ~~**One `barbell` implement, two bars.**~~ **FIXED** (`30ccb9b`). Split into
  three, on the rule *count the bar when its weight is a fact, leave it out when
  counting it would be a guess*: `ez_bar` (known ~10kg, counted, ladder starts at
  the bar), `barbell` (free Olympic bars run 15-20kg here and are unreliably
  marked, so uncounted), `smith_bar` (counterbalanced, plates are the load).
  `barbell` was kept rather than renamed so existing plans and logs still parse.
- ~~**A zero-load bar cannot be expressed.**~~ **FIXED** (`30ccb9b`). The bar
  ladders now start at 0, so `snapToRung('smith_bar', 0)` is `0`. The empty Smith
  bar — his squat on-ramp — no longer records as 5kg of plates that were never on.
- ~~**`completed` is independent of whether anything was logged.**~~ **FIXED**
  (`30ccb9b`). Exports `completedWithoutSets: true` for that combination. The state
  itself is deliberately *not* blocked: an exercise done without numbers is still
  done, and refusing the tap moves the loss somewhere quieter instead of recovering
  it. What was missing is that the Log never said so.
- ~~**`npm run lint` fails on `main`**~~ **FIXED** (`7eeac9e`), and lint is now a
  CI step (`30ccb9b`) so it cannot silently come back. Fixed structurally: the
  screen splits where `plan`/`draft` are known to exist, so the day seeds from a
  lazy `useState` initializer and the offending effect is gone.

⚠ **`gym-profile.json` changed**, and it is canonical and mirrored to the skill.
**Do not run `sync-skill-data` until the build is installed on the phone** — the
skill's library must never get ahead of the app's.

## Code-level (actionable now)

- **Off-ladder loads snap silently, with no trace.** `snapToRung` rounds to the
  nearest rung and says nothing, so nothing distinguishes "snapped" from "entered".
  The 3kg dumbbell that exposed this is now a real rung, but the behaviour is
  unchanged for the next weight the ladder does not model.
- **`kneeSensitive` is dead data.** Live on 14 patterns + `MovementPattern`, read
  by nothing since the KNEE CAUTION chip was removed. Don't delete or wire it —
  it's part of the AI constraint-model decision (`ai-connection.md` §2.6).
- **`pending` is keyed by row index** (`hero-card.tsx` — the accordion it used to
  live in is gone). Index-as-identity; removing a row shifts the ones below it.
  Mitigated by clearing all pending edits on removal — a guard, not a model.
- **History is `ScrollView` + `.map()`**, no `FlatList`. Same in the exercise
  sheet's pager: every exercise in the day is mounted at once. Fine at 5-8 per
  day; neither grows unbounded in practice.

## Model-level (open, deferred to schema/AI work)

- **Basis is a label only** (`gym-profile.ts`) — nothing stops two sets on
  different implements being compared as if they shared a basis.
- **`targetReps` is a string** holding reps, seconds and minutes (`"12-15"`,
  `"20s"`, `"20min"`); a logged plank's `reps` silently means seconds.
- **No effective load.** Bodyweight logs as `0 kg`; assisted work stores the
  *assist*, not `bodyweight − assist`. A 91 kg and a 60 kg pull-up read identical.
- **Unit welded into field names** (`weightKg`, `targetWeightKg`) — lb support is
  a schema change, not a setting.
- **The person isn't modelled in the app** — bodyweight, goals, split, limitations
  live in the skill's `SKILL.md` prose (see the data-duplication finding).
