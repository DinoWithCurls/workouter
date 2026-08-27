# Releases

Shipped work, newest first — one line each. When a planning doc's work lands
here, that doc is deleted. This file plus git history is the record; we don't
keep planning docs around after they're built.

## 2026-08-27
- **The EAS build workflow installs `eas-cli` with npm.** The first merge to `main`
  under the new CI trigger produced no APK: `expo/expo-github-action@v8` defaults to
  yarn for its global install and exited 1 on `eas-cli` 22.6.0, before the token was
  ever read, so `eas build` never ran. That global install was the only thing in this
  repo touching yarn — nothing else in CI, nothing locally — and it failed on a machine
  where npm is what the lockfile is written for. `packager: npm`. The token itself is
  still unproven: the run died upstream of it, so a missing `EXPO_TOKEN` would look
  like the next failure, not this one.
- **Skill v2 is the installed skill.** It had been staged since 2026-08-11 while v1
  stayed live, so every rule written into it in that time reached nobody — including
  the pain-override clearing clause and the reshaped `openIssues`. v1 kept the person
  inline as prose (bodyweight, height, an undated "slight knee issue") and forbade
  three fields that no longer exist. `npm run promote-skill` does the copy and
  `:check` reports drift, because two unversioned directories outside the repo is
  exactly the drift no test could see. v1 is archived at `../skill-v1-archive` —
  outside `~/.claude/skills`, since any directory there with a SKILL.md is registered
  as a skill and an archive left in place becomes a second competing one.
- **The exercise sheet no longer comes back parked between two exercises.**
  Reported from real use: leave the sheet open on a lift, background the app, come
  back, and the pager looks stuck mid-swipe. A `ScrollView` holds its offset in
  pixels while a page index is `offset / width`, so a width change re-points the
  same offset somewhere else — and placement was one-shot, latched behind a
  `placed` ref on the first layout, after which a layout pass updated the width and
  nothing re-scrolled. Android re-lays this out on the way in and out of the
  background. The existing guard could not catch it either: `pageWidth` was in the
  effect's deps, but `settledIndex.current === index` returned early whenever only
  the width had moved. The pager now re-anchors on a width change as well as an
  index change, and again when the app returns to the foreground — which also
  covers the second route in, a swipe whose momentum was interrupted by
  backgrounding so `onMomentumScrollEnd` never fired and the page never settled.
- **The movement library describes movements again.** Seven cues were written for
  one person's knee rather than for the movement — two of them instructing the
  reader to "flag it in the app", one recommending a recumbent bike as "a fine
  default on a leg day". The `kneeSensitive` boolean went on 2026-08-06 for exactly
  this reason; its *selection* survived in a test that iterated
  `['leg_press', 'leg_extension', 'goblet_squat']` — his profile's `watch` list,
  character for character — under the name "movements that load them deeply", while
  five movements that load the knee as deeply were absent. The real warnings stay,
  now asserted across all nine, and a second test fails the build on any cue that
  names a person or an app. Library `version` 2 → 3.
- **`sync-skill-data` knows about both skills.** It only ever wrote to the installed
  skill, so `skill-v2`'s references were being kept by hand and had fallen behind.
  It now writes to both, skips a destination that isn't installed, and takes
  `--check` to report drift without writing. Local only: CI can see neither
  destination, which is why the drift was invisible.
- **CI typechecks.** `npm run typecheck` exists and runs in CI. The README had
  documented `tsc --noEmit` as one of three checks since it was written; CI ran two.
- **Re-importing a changed week no longer re-attaches its log to the wrong
  movements.** The draft is keyed by position, so a replan that reordered or
  replaced an exercise slid every logged set onto whatever took that slot — a
  well-formed Log describing a lift that never happened. `remapDraftToPlan` now
  carries the log across by `patternId` and occurrence, so a movement that moved is
  followed and a movement that is gone is dropped rather than misattributed.
  Keeping the log on re-import was always right; keying it to an index was not.
- **The store has tests.** It was the only module that could lose a week of
  training and the only one with none. Seven, covering hydration through a corrupt
  value, the remap, and each `deleteWeek` fallback — and they immediately found
  that `importPlan` and `deleteWeek` read a `weeksRef` synced in an effect, so two
  imports before it flushed dropped the earlier week from the index while its plan
  stayed on disk, orphaned. Both now read the canonical list from storage; the
  refs are gone.
- **Typing a note no longer re-renders the week.** Notes were written through per
  keystroke, so each character produced a new `WeekDraft`: the screen re-walked the
  whole week twice and the sheet's `handleComponent` changed identity, which React
  reads as a new component type — remounting the grabber, title and segment bar on
  every character. Notes are held locally and committed on blur, and the segment
  bar takes a `done` array rather than the draft.
- **History reflects what you just logged.** Its rows came from an effect keyed on
  `[weeks]`, so after the first visit every set logged afterwards was invisible.
- **The screen no longer shows a new week's header over the old week's day.**
  `Week` is keyed on `plan.week`.
- **Smaller:** trailing prose after a plan's JSON is now stripped rather than
  reported as a truncated paste; `loggedAt` is stamped in local time instead of UTC,
  which was dating any export before 05:30 to the previous day; export, import,
  clipboard and week-switch failures surface instead of silently doing nothing;
  IMPORT is guarded against a double tap; and the exercise rows on This Week have
  accessibility labels.
- **A corrupt stored value no longer bricks the app at the splash screen.** The
  hydration effect in `store.tsx` had no `try`/`catch` and `setReady(true)` as its
  last line, so a single truncated write — the OS killing the app mid-`setItem` —
  threw, rejected the promise, and left `ready` false forever. `App.tsx` holds the
  splash until `ready`, so the only way out was clearing app data, which is the
  log. Reads now go through `readJson`, which treats anything unparseable as
  absent, and `setReady(true)` moved into a `finally`. The `ErrorBoundary` could
  never have caught this: it catches render throws, and this was an async
  rejection.
- **"Done" means one thing again.** `isDayComplete` asked for the `completed` flag
  alone while the exercise rows above it ticked on `isExerciseComplete` (the flag
  *or* every planned set logged), so a fully logged day showed a column of ✓ under
  a day that claimed to be unfinished — and `initialDayNumber` reads it, so the app
  reopened on that finished day the next morning. Resolved toward
  `isExerciseComplete`: if the sets are in, an extra confirmation tap per exercise
  buys nothing. MARK COMPLETED keeps its real job, which is work done without
  numbers. Three tests, where the case was previously pinned in neither direction.
- **CI runs on the branch the work actually happens on.** It gated on
  `pull_request: branches: [main]` while every feature branches off `dev/0.0.1` and
  merges back into it — so a week of PRs ran no tests and no lint, and five
  features met at the weekend merge untested together. The same gap that let a lint
  error sit on main for days, reopened one branch down.
- **The difficulty chip is a 48dp target.** `Pill` was ~28dp with no `hitSlop`, in
  an app that derives every other target from `MIN_TARGET_DP`. It renders the
  difficulty rating — the input the export gate blocks the week on, and the one the
  coach weights above the numbers. Smallest target, highest-value tap.
- **Two Android permissions dropped.** `READ_/WRITE_EXTERNAL_STORAGE` were never
  needed: the picker goes through the Storage Access Framework, the log is written
  to the app's own cache directory, and sharing hands it out via FileProvider.
- **Android Auto Backup stays on, and the README stops claiming otherwise.** It was
  turned off earlier the same day to make "no accounts, no cloud" true, then turned
  back on: the design law is that the app has no *server*, which is still exactly
  true, and trading real protection against a lost phone for the literal accuracy of
  one word is the wrong side of that trade while a training history has no other
  home. The README now says what actually happens instead.

## 2026-07-31
- **`expo-haptics` is gone, and not replaced.** 16 call sites across 8 files. Not
  swapped for another haptics library — that would move the dependency without
  moving off Expo, which is the point. Logging a set is silent now; the pop-in on
  the weight number is the only confirmation left that it landed.
- **`expo-router` replaced with React Navigation.** `src/app/` becomes `src/screens/`
  plus `src/navigation/`, `App.tsx` owns the provider tree and `index.js` registers
  it. The three-tab bar is still native, now via `react-native-bottom-tabs`. Route
  types come from declaring `ReactNavigation.RootParamList` rather than
  `typedRoutes`, so there is no codegen step. Tab icons are rasterised from the
  Material font by `react-native-vector-icons` — the native bar takes an image
  source on Android, not a symbol name the way `expo-router` did.
- **The README describes the app that exists.** It still had a Design section about
  Material 3 seeded from cobalt and a Layout tree listing `exercise-card.tsx`,
  `ui/chip.tsx`, `ui/stepper.tsx` and `theme/` MD3 tokens — four things deleted on
  2026-07-26 — plus a logging walkthrough built on the accordion. Rewritten to the
  sheet, the ladder, receipts and Rack × Rung. `decisions.md` also stopped claiming
  to be newest-first while being appended to.
- **The component-test harness reaches components that need providers.**
  `renderWithProviders` mirrors `_layout.tsx` in the same order and supplies safe-area
  metrics, so anything can be rendered, not just what needs the palette alone. With it:
  `RungLadder` (which weights the control can express) and the sheet's mounting rule
  (checked by falsification — reverting the window fails three of four).
- **The export dialog decides its three states once.** `dialog.tsx` was already
  simple; `index.tsx` was branching between "nothing logged", "ratings missing" and
  "ready" separately in `title`, `supportingText`, `actions` and the children.

## 2026-07-30
- **The sheet opens without mounting the whole day.** Tapping an exercise used to
  mount every `HeroCard` and SVG figure in that day — 5-8 of them — before the sheet
  could present, which was the bulk of the delay before any animation started. Cards
  now mount for the page you are on and its two neighbours, and grow from there.
  Pages are **revealed and never hidden again**: unmounting what leaves a window
  would silently discard the weight and reps you had dialled in but not yet logged.
- **The app survives 200% system font size.** Twelve fixed-height text buttons
  became `min-h-*` plus padding — identical at 1×, taller past it — so LOG SET,
  EXPORT, IMPORT, TRY AGAIN, MAKE ACTIVE, DELETE and the dialog actions grow with
  the setting instead of clipping. Three controls cap their multiplier instead,
  because their geometry *is* the control: the ± keys (painted at the 48dp minimum
  target), the rung labels (a fixed track above ticks whose heights carry meaning)
  and the import screen's round `i`. The caps are derived from the box in
  `ui/type-scale.ts`, not picked, and the derivation returns *no cap* when a box
  already survives 2× — which is why the sheet's ✕ was left alone.

## 2026-07-29
- **`hero-card.tsx` split, 554 → 364 lines.** The split lines already existed
  inside the file; they are files now. `hero/exercise-header.tsx`,
  `hero/cues-panel.tsx` (which owns its own open/closed state, so the card no
  longer tracks it), `hero/receipt.tsx`, `hero/reps-row.tsx` and `hero/pop-in.ts`;
  `Pill` went to `ui/` because it does not know whether it is selecting an
  implement, a ROM variant or a difficulty. What stayed is the set-editing state
  and the one region that reads it. Deleted with this line:
  `docs/code-structure.md` — it was written to debug the sheet branch, and its
  call chain (`hero-card` → `exercise-sheet` → `ui/dialog.tsx`) stopped being true
  when the sheet became `@gorhom/bottom-sheet`.

## 2026-07-26
- **Rack × Rung — the app's own design language, and one-exercise-at-a-time
  logging.** Material and the accordion are both gone. Colour is data: four
  authored palettes (Court/Chalk × light/dark) behind eight semantic slots, with
  the colourway switchable in-app; no component holds a hex. Logging moved into a
  partial-height bottom sheet paged sideways between lifts, with only the active
  set expanded and done sets as tappable receipts, and the weight control is now
  the Rung ladder — the gym's real rungs, with the plan's target as a fixed mark.
  Deleted with this line: `docs/ui-redesign-plan.md`, the mocks,
  `exercise-card.tsx`, `chip.tsx`, `stepper.tsx`, `md3.ts`, `use-theme.ts`. The
  §10 design debt (dead `motion.*` tokens, unused type scale) went with the file
  it lived in.
- **The four must-fixes that gated that branch.** One `barbell` implement became
  three, on the rule *count the bar when its weight is a fact, leave it out when
  counting it would be a guess* — `ez_bar` (~10kg, counted), `barbell` (unreliably
  marked, uncounted), `smith_bar` (counterbalanced). Bar ladders start at 0, so the
  empty Smith bar stops recording as 5kg of plates that were never on. An exercise
  marked done with no sets now exports `completedWithoutSets: true` instead of
  looking like a lift that produced no numbers. `npm run lint` passes again and is
  now a CI step.
- **Implement swaps are recordable.** Four mappings widened
  (`overhead_triceps_extension`, `preacher_curl`, `calf_raise` → dumbbell;
  `seated_chest_press` → plate-loaded), and the basis label (`KG / DUMBBELL`,
  `KG (TOTAL PLATES)`) now shows even when there is only one implement — it was
  hidden exactly where it was needed most. Week 2 lost three exercises to this.
  (PR #8)
- **The 3kg dumbbell rung.** This gym has one odd 3kg pair; without it,
  `snapToRung` silently recorded a 3kg lift as 2.5. (PR #7)
- **Library rollout completed** — 42 → 72 patterns installed, skill re-synced, and
  the §9 `SKILL.md` replacement pasted in. `library-research.md` and
  `library-expansion-plan.md` are deleted with this line: the research is in the
  library, the plan's §9 is in `SKILL.md`, and git holds the rest.

## 2026-07-25
- **Base cleanup.** Docs purged (~1,080 stale lines; `PLAN`/`PROGRESS`/`BUGS`
  replaced by this file + `docs/known-issues.md`); `README` de-staled to match the
  code; declared deps 31 → 22 and the scaffold web target removed; `expo-file-system`
  declared (it was imported but undeclared, riding on Expo's hoisting).
- **Set-editing rules extracted** from `exercise-card.tsx` to
  `store/set-editing.ts`, with 17 tests where there were none (98 → 115).
- **`docs/decisions.md` added** — durable record of choices, exempt from the
  delete-the-doc rule below.

## 2026-07-24
- **Movement library: 42 → 72 patterns.** Full confirmed gym inventory now
  covered; 8 pattern ids renamed/split; per-muscle test floors added
  (incl. `forearms`). (PR #6)
- **CI/CD.** `npm test` gates every PR; an EAS `preview` build auto-fires on
  merge to `main`; `main` is protected (PR-only, force-push blocked). (PR #5)
