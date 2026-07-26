# Known issues

Live, verified issues only. The old `BUGS.md` catalogue (2026-07-20) is gone —
most of it was fixed since (store context split, positional day model, N-day
plans, error boundary, debounced import, arm64-only APK). Vocabulary/model notes
live in `CONTEXT.md`; the AI-era model questions live in `docs/ai-connection.md`.

## Code-level (actionable now)

- **Off-ladder loads snap silently, with no trace.** `snapToRung` rounds to the
  nearest rung and says nothing: on the dumbbell ladder `3` becomes `2.5` and
  `3.5` becomes `2.5` too. That is correct behaviour for a typo and wrong for a
  weight that genuinely exists — Decathlon-style home sets sell a 3 kg dumbbell,
  which this gym profile has no rung for (2026-07-26). The log then records a lift
  that did not happen, and nothing distinguishes "snapped" from "entered". The
  ladder models one gym; a second source of weights has no representation.
- **One `barbell` implement, two bars with different self-weights.** Its label is
  `KG (PLATES)` and `snapToRung` treats it as plates-only, which is right for the
  Smith (counterbalanced, effectively weightless) and wrong for the EZ bar (~10kg,
  confirmed 2026-07-26). A preacher curl "at 10kg" means the bar itself, but the
  card will say `KG (PLATES)`. Implement is modelled per *kind*, not per *bar*, so
  there is nowhere to record a bar's own weight. Worked around in plan `notes` for
  week 3.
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
