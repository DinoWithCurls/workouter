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

- **Re-importing a week whose exercises changed silently re-attaches its log.**
  `importPlan` keeps the existing draft on purpose — losing a session because the
  plan was re-pasted would be unforgivable, and that reasoning stands. But the
  draft is keyed `${dayNumber}:${exerciseIndex}`, so it is keyed to a *position*,
  not to a movement. Re-import a corrected week that reorders or replaces an
  exercise and every logged set slides onto whatever now occupies that index: sets
  performed on a leg press are exported as sets on whatever replaced it, with the
  new exercise's targets attached. Nothing warns, nothing fails, and the Log looks
  perfectly well-formed — the coach reads a lift that never happened.

  Safe for a typo fix, silently wrong for a replan, and there is nothing in the UI
  that distinguishes the two. Found 2026-08-27 while planning the week 5 redo,
  which is exactly this case. **Workaround until it is ruled on: issue a replan as
  the next week number rather than re-importing the old one.** Real fixes, none
  chosen: key the draft by `patternId` + occurrence; or diff the incoming plan
  against the stored one and warn on the exercises that moved; or refuse to keep a
  draft when the day's `patternId` sequence changed.

- **`history.tsx` cannot be rendered under the test harness.** Even its empty
  state — which returns before any `Animated.View` mounts — times out RNTL's async
  `render` at 5s. `this-week.tsx` renders fine through the same
  `renderWithProviders`, so it is something in this screen, not the harness.
  Untriaged; suspects are `useReducedMotion` plus the `LinearTransition` import, or
  the effect's `Promise.all`. It means the staleness fix below shipped on code
  evidence rather than a falsification test, which is the wrong way round.

- **Off-ladder loads snap silently, with no trace.** `snapToRung` rounds to the
  nearest rung and says nothing, so nothing distinguishes "snapped" from "entered".
  The 3kg dumbbell that exposed this is now a real rung, but the behaviour is
  unchanged for the next weight the ladder does not model.
- **`pending` is keyed by row index** (`hero-card.tsx` — the accordion it used to
  live in is gone). Index-as-identity; removing a row shifts the ones below it.
  Mitigated by clearing all pending edits on removal — a guard, not a model.
- **History is `ScrollView` + `.map()`**, no `FlatList`. Fine at a handful of weeks
  and it does not grow unbounded in practice. The sheet's pager used to share this
  problem and no longer does — it mounts a card for the current page and its
  neighbours (`decisions.md`, 2026-07-30). The pager's *pages* are still all present,
  so every `BottomSheetScrollView` registers with the sheet's gesture coordinator;
  harmless while `enableContentPanningGesture` is off, and not if it were turned on.
- **`HeroCard` only renders inside the sheet.** Its notes field is a
  `BottomSheetTextInput`, which reads the enclosing sheet's context and throws
  without one — that reporting is what keeps the field clear of the keyboard. Not a
  problem: the sheet is the card's only home, and History's cards are separate
  read-only components. It only shows up in tests, which mock it (`jest.setup.js`).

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
