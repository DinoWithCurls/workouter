# Known issues

Live, verified issues only. The old `BUGS.md` catalogue (2026-07-20) is gone —
most of it was fixed since (store context split, positional day model, N-day
plans, error boundary, debounced import, arm64-only APK). Vocabulary/model notes
live in `CONTEXT.md`; the AI-era model questions live in `docs/ai-connection.md`.

The four must-fix items that gated the UI branch are **fixed** — three bars, a
loggable empty bar, `completedWithoutSets`, and lint green and in CI. They are not
listed here any more: `RELEASES.md` has the summary and `docs/decisions.md` the
reasoning, and a list of solved problems is not a list of known issues.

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
  day; neither grows unbounded in practice. Since the sheet moved to
  `@gorhom/bottom-sheet` those pages are `BottomSheetScrollView`s, so all of them
  also register with the sheet's gesture coordinator. Harmless while
  `enableContentPanningGesture` is off; it would not be if that were ever turned on.
- **`HeroCard` cannot render outside the sheet.** Its notes field is a
  `BottomSheetTextInput`, which reads the enclosing sheet's context and throws
  without one — that reporting is exactly what keeps the field clear of the
  keyboard, so it is the fix working, not an accident. The cost is a component
  coupled to its container: tests mock it (`jest.setup.js`), and reusing the card
  anywhere else would mean injecting the input rather than importing it.

## Unverified rather than broken

- **One sheet path is still unchecked since the migration** (2026-07-29): tapping
  the peek — the strip of day list left visible above the sheet — which the
  backdrop closes on. Everything else has been device-verified since the move to
  `@gorhom/bottom-sheet`: the keyboard and notes field, drag-to-dismiss, the ✕,
  swiping between exercises, and Android back (which gorhom wires, where the
  hand-rolled sheet had no `BackHandler` at all and back fell through to the
  navigator).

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
