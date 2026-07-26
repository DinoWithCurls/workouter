# Known issues

Live, verified issues only. The old `BUGS.md` catalogue (2026-07-20) is gone —
most of it was fixed since (store context split, positional day model, N-day
plans, error boundary, debounced import, arm64-only APK). Vocabulary/model notes
live in `CONTEXT.md`; the AI-era model questions live in `docs/ai-connection.md`.

## ⚠ MUST FIX before the UI branch merges

His call, 2026-07-26: these ride on `feat/ui-redesign` rather than getting branches
of their own. **Do not merge that branch with these still open — raise them first.**

- **One `barbell` implement, two bars with different self-weights.** Its label is
  `KG (PLATES)` and `snapToRung` treats it as plates-only, which is right for the
  Smith (counterbalanced, effectively weightless) and wrong for the EZ bar (~10kg,
  confirmed 2026-07-26). A preacher curl "at 10kg" means the bar itself, but the
  card says `KG (PLATES)`. Implement is modelled per *kind*, not per *bar*, so
  there is nowhere to record a bar's own weight. Worked around in plan `notes` for
  week 3 — the workaround is prose he has to read mid-set, which is not a fix.
- **A zero-load bar cannot be expressed.** `barbell` rungs start at 5, and
  `snapToRung` clamps anything at or below the first rung up to it — so
  `snapToRung('barbell', 0)` is `5`. On a counterbalanced Smith the empty bar is a
  real, meaningful load (it is the squat on-ramp), and logging it truthfully is
  impossible: it records as 5kg of plates that were never on. Same class of bug as
  the missing 3kg rung, which is now fixed.
- **`completed` is independent of whether anything was logged.** Three week-2
  exercises exported with `completed: true` and `setsLogged: []` — the work lived
  in `notes` as prose. Progression reads `setsLogged`, so those exposures are
  invisible while the day still reads as finished. Either the flag should reflect
  logged sets or the export should say plainly that a completed exercise has none.
- ~~**`npm run lint` fails on `main`**~~ — **FIXED 2026-07-26 on this branch**
  (`7eeac9e`). It was `src/app/index.tsx:30`, `react-hooks/set-state-in-effect`:
  `setSelectedDayOverride` called in a `useEffect` body, cascading a render on
  every plan/draft change, and it mattered beyond style because `app.json` sets
  `"reactCompiler": true`. Fixed structurally, not suppressed — the screen splits
  where `plan`/`draft` are known to exist, so the day seeds from a lazy
  `useState` initializer and the effect is gone. `npm run lint` is now clean.
  **Still open: add lint to CI**, which runs only `npm test` today. That was the
  other half of this item and is the part that stops it coming back.

## Code-level (actionable now)

- **Off-ladder loads snap silently, with no trace.** `snapToRung` rounds to the
  nearest rung and says nothing, so nothing distinguishes "snapped" from "entered".
  The 3kg dumbbell that exposed this is now a real rung, but the behaviour is
  unchanged for the next weight the ladder does not model.
- **`kneeSensitive` is dead data.** Live on 14 patterns + `MovementPattern`, read
  by nothing since the KNEE CAUTION chip was removed. Don't delete or wire it —
  it's part of the AI constraint-model decision (`ai-connection.md` §2.6).
- **`pending` is keyed by row index** (`exercise-card.tsx`). Index-as-identity;
  removing a row shifts the ones below it. Mitigated by clearing all pending edits
  on removal — a guard, not a model.
- **History is `ScrollView` + `.map()`**, no `FlatList`. Fine at current size;
  grows unbounded.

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
