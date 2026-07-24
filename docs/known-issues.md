# Known issues

Live, verified issues only. The old `BUGS.md` catalogue (2026-07-20) is gone —
most of it was fixed since (store context split, positional day model, N-day
plans, error boundary, debounced import, arm64-only APK). Vocabulary/model notes
live in `CONTEXT.md`; the AI-era model questions live in `docs/ai-connection.md`.

## Code-level (actionable now)

- **The weight stepper ignores the rung ladder.** `WEIGHT_STEP = 2.5`
  (`exercise-card.tsx:24`) still drives the stepper (`step={WEIGHT_STEP}`), even
  though `gym-profile.ts` already models real rungs (`nextRung` / `snapToRung`).
  So the stepper can still produce an off-ladder load (27.5 on a 5 kg stack).
  Wire the stepper to the implement's rungs.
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
