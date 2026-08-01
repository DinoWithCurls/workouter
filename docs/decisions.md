# Decisions

Choices that were argued once and shouldn't be re-argued from scratch. Each entry
says what was decided, why, and — where it matters — what would change the answer.

**This file is not a planning doc.** The convention elsewhere is implement → one
line in `RELEASES.md` → delete the doc. This one persists: a plan describes work
that stops existing once it's done, a decision keeps applying afterwards.

**Oldest first** — entries are appended, so the newest is at the bottom. (This said
"newest first" for a long time while the file did the opposite.)

---

## 2026-07-25 — Stay on Expo; don't move to React Navigation or hand-roll

**Decided:** keep `expo-router`, `expo-haptics`, `expo-sharing`, `expo-clipboard`.

> **Superseded 2026-07-31** for `expo-haptics` and `expo-router` — see *"Leave Expo,
> starting with haptics and the router"* at the bottom of this file. This entry stays
> because its reasoning was never wrong; what changed is the goal it was serving.

Prompted by "could these not be done via React Navigation or in-housing?"

- **`expo-router` → React Navigation** is the only swap with a real argument: its
  dep tree is fat and web-flavoured for a 3-tab Android app (`@radix-ui/react-tabs`,
  `vaul`, `@testing-library/jest-dom`, `server-only`). But in SDK 57 expo-router
  no longer sits on React Navigation — it ships its own `standard-navigation`, and
  `@react-navigation/*` isn't installed at all. So this is adopting a different
  stack, not unwrapping a layer: it means adding 2+ deps, rewriting `src/app/`,
  and losing `typedRoutes`. It is a spine replacement, not cleanup.

  **Corrected 2026-07-29**, on his challenge. This entry used to claim the swap
  also meant losing a real native tab bar "for a JS-drawn one". Half true, and the
  half that was false mattered. `@react-navigation/bottom-tabs` *is* JS-drawn, but
  native bottom tabs exist for React Navigation 7 via `react-native-bottom-tabs` +
  `@bottom-tabs/react-navigation` (1.4.0), which wrap the real platform tab bars.
  Community-maintained rather than official, and they ship native code — so keeping
  a native tab bar through this swap costs two further dependencies and a prebuild,
  it is not simply unavailable. The conclusion above survives on the other grounds;
  this particular argument does not, and should not be reached for again.
- **`expo-haptics`** — RN core `Vibration` is a crude motor buzz; haptics gives
  selection clicks and success/error patterns, wired into 10+ sites as the
  confirmation that a set logged. In-housing it properly means a native module.
- **`expo-sharing`** — RN core `Share` handles text/URL, but Android file sharing
  needs a `content://` FileProvider URI, which is what `expo-sharing` plus
  `enableFileSharing` sets up. Without it, Share-file dies and only Copy JSON is left.
- **`expo-clipboard`** — RN core `Clipboard` warns it is extracted and slated for
  removal, pointing at `@react-native-clipboard/clipboard`: another third-party dep.

**What would change this:** wanting off Expo entirely. Then `expo-router` is the
only hard coupling; the small modules are each one thin file over a native API and
can be swapped individually, later, without touching each other.

---

## 2026-07-25 — Undeclaring a package is not removing it

**Decided:** drop unused packages from `package.json` even when they stay on disk.

Of 9 packages taken out of the manifest, only 4 actually left `node_modules`
(`expo-device`, `expo-image`, `expo-web-browser`, `react-native-web`). The other 5
— plus `expo-constants`, `expo-font`, `expo-linking` — are still installed because
`expo-router` and `expo` depend on them. Notably `expo-router` itself pulls
`@expo/ui`, `expo-glass-effect` and `expo-symbols`.

Worth doing anyway: the manifest should say what *this app* imports. But the win is
honesty, not disk or bundle size — the Android bundle came out byte-identical
before and after (`entry-af80b058….hbc`).

**Corollary, learned the expensive way:** `expo-file-system` was being imported by
`lib/export.ts` while undeclared, resolving only through Expo's hoisting. Declare
what you import; don't declare what you don't.

---

## 2026-07-25 — No web target

**Decided:** removed `react-dom`, `react-native-web`, the `app.json` `web` block,
the `npm run web` script and `favicon.png`.

None of it was a choice — it all arrived in `273e999 "Initial commit"` from the
`create-expo-app` scaffold. Android is the only target; iOS isn't scoped. Every
zero-reference package in the tree traced to that same commit; nothing added
deliberately since was unused.

---

## 2026-07-25 — `expo-system-ui` kept

**Decided:** keep it, despite zero imports.

Unlike the others it is a direct dep only — nothing else pulls it, so removing it
genuinely removes the native module. It backs `"userInterfaceStyle": "automatic"`,
so the risk of dropping it is a white flash or wrong root background in dark mode.

**Closed 2026-07-29.** This sat here as "pending a device check" for four days while
the app ran on two phones and an emulator, in both schemes, across the whole UI
redesign — no flash and no wrong background has ever been reported. The check
happened; nobody wrote it down. Keeping it is now a settled decision rather than a
deferral, and removing it later would be a fresh one needing its own reason.

---

## 2026-07-25 — Decompose `exercise-card.tsx` by logic, not by view

**Decided:** extract the editing rules to `store/set-editing.ts`; leave the JSX alone.

The card is 544 lines with several concerns fused, but the Tide redesign kills the
accordion for one-at-a-time swipe in a bottom sheet — so splitting it into
presentational sub-components now is work the redesign deletes. The state machine
survives any presentation, so that is the durable half.

This also follows the seam the codebase already had: pure decisions live in
`store/` and are tested there (`log.ts` has ~12 tests on prefill/re-baselining),
while components wire them up. The editing rules had never crossed that line and
so had no tests — including the two subtlest ones: logging an extra row must stop
it counting as extra (or the row count grows on every fill), and removing a row
drops *all* pending edits because row indices shift underneath them.

17 new tests; 98 → 115.

**Deferred, on purpose:** the presentational split — `SetRow`, `SpotItDrawer`,
`ExerciseHeader`. The card is still ~535 lines and still has fused view concerns.
That is not an oversight; it is this decision.

**Pick this up when the Tide redesign starts.** At that point the JSX is being
rewritten anyway, so do the split *as part of* the new components rather than
twice. `set-editing.ts` should need no changes — if the redesign forces edits to
it, that is a signal the extraction drew the line in the wrong place, and worth
saying out loud rather than patching around.

---

## 2026-07-25 — The weight stepper was never bypassing the rung ladder

**Correction, not a decision** — recorded because it was asserted wrongly once.

An earlier note claimed `WEIGHT_STEP = 2.5` bypassed the `gym-profile.ts` rungs.
It did not. The card already passed `ladder={{next, prev, snap}}`, and in
`stepper.tsx` the ladder takes precedence outright: `bump()` ignores `step` and
`commit()` snaps hand-typed values through `ladder.snap`. `WEIGHT_STEP` was a
shadowed fallback prop and has now been deleted. The 5.5 kg-dumbbell class of
error is genuinely fixed and covered by `gym-profile.test.ts`.

---

## 2026-07-26 — `rungWindow` returns a short list rather than a fixed count

The Rung ladder needs a stretch of the rack, not a single step, so `rungWindow`
joins `nextRung`/`prevRung`/`snapToRung` in `gym-profile.ts`.

The decision inside it: **when the ladder runs out, the window comes back
shorter.** The alternative — keep the count fixed by borrowing extra rungs from
above — was rejected twice over. It slides the current rung off the centre of the
control, so the ladder stops meaning what it looks like; and at the bottom of the
rack it would draw ticks below the lightest dumbbell in the gym, inventing
weights, which is the exact class of fiction `snapToRung` exists to prevent.

**Both ends clamp, not just the bottom.** `prevRung` stops at `rungs[0]`, and
`cardio` has `beyondStep: 0` so `nextRung` stands still too. A loop that trusted
either to keep moving would emit duplicates and draw three ticks over one rung.
Guarded in both directions, with a test for each.

*What would change this:* a rung ladder rendered as a scrolling track rather than
a fixed row of ticks. Then a fixed count buys stable layout and the short-window
argument weakens.

## 2026-07-26 — The Hero card is a new file, and the seam from 2026-07-25 held

`hero-card.tsx` is new rather than a rewrite of `exercise-card.tsx` (542 lines).
The accordion path stays alive and logging sessions until the bottom sheet lands,
so no commit leaves the app half-rebuilt. Only the card's *container* changes at
that point, so the component is not throwaway.

**The prediction in the entry above it came true:** `set-editing.ts` needed
**zero changes** to serve a completely different card shape. `commitDecision`,
`removeDecision`, `valueAt`, `canRemoveRow` and `isRowChecked` all transferred as
they are. That was the stated test of whether the extraction drew its line in the
right place, and it passed — the Hero is presentation only.

One thing the Hero adds that the accordion had for free: with only one set
expanded, a *done* set needs a way back. Tapping a receipt selects it for
correction and the log button becomes "Save change" — which is `commitDecision`'s
existing `update` mode, not a new rule.

*What would change this:* if the sheet ends up needing the card to own gesture
state, "presentation only" stops being true and the split needs revisiting.

## 2026-07-26 — Rack's hard shadow is a sibling View

`shadowOffset`/`shadowRadius` and Android's `elevation` both blur, and elevation
gives no way to switch the blur off. A blurred shadow reads as glass — the
previous design language we left because it had no dark mode. Drawing the shadow
as a solid offset rectangle behind the panel is the only way to get the same hard
edge on both platforms, and the only way it can take its colour from the palette
rather than from black at an opacity.

Also: border **width** is written `border-[3px]`, not the `border-ink` key in
`tailwind.config.js`. That key collides with the `ink` colour name — `border-ink`
means both "3px" and "ink-coloured", and `border-chip border-ink` resolves by
rule order. Splitting width from colour removes the ambiguity.

---

## 2026-07-26 — The accordion is dead, and the Hero absorbed what it carried

`src/app/index.tsx` is now a day *list* with a bottom sheet over it, and
`exercise-card.tsx` (542 lines) is deleted along with `ui/chip.tsx` and
`ui/stepper.tsx`, which had no other consumer.

**The Hero's three deferrals had to be undone first.** Notes, the how-to drawer
and the figure were left out of the first cut on the grounds that the accordion
still carried them — which stopped being true the moment the accordion died.
`draft.notes` and `draft.romVariant` are both *exported in the log JSON*, so
shipping the sheet without them would have quietly dropped two fields the coach
reads, and notes in particular is where a time-pressure substitution gets
recorded. `restSeconds` was the fourth, caught on a parity read-through.

The figure now shows **by default** rather than behind a toggle (§3): in a card
that no longer shares the screen with five others there is room, and recognition
is worthless if you have to go looking for it. Cues stay collapsed.

*What would change this:* nothing about the accordion — but if the sheet turns
out to be wrong on a device, the thing to restore is the *container*, not the
card. The Hero is independent of it.

## 2026-07-26 — Sheet dismissal lives on the header, not on the card at scroll-top

Short version (the plan doc that held the long one is deleted): the scroll-position-aware
version needs a shared flag written by each page's scroll handler and read by the
pan gesture, and `reactCompiler` rejects both halves under
`react-hooks/immutability` — a shared value cannot be written after an effect
reads it, nor mutated through a prop.

Worth stating plainly: **the linter surfaced this, it did not decide it.** Putting
the drag on the header removes the ambiguity instead of resolving it per-frame at
runtime, so a downward drag on the card can never be a dismiss that was meant as a
scroll. Tapping the peek above the sheet is the second way out.

*What would change this:* the header proving hard to hit one-handed mid-set.

## 2026-07-26 — `npm run lint` passes again (must-fix #4)

The failure was `react-hooks/set-state-in-effect` at `index.tsx:30` — an effect
that seeded the selected day once `plan` and `draft` arrived. Fixed structurally
rather than suppressed: the screen now splits at the point where those are known
to exist, so the day seeds from a lazy `useState` initializer and the effect is
gone. Deliberately still does not recompute — finishing the day you are looking at
must not yank you to the next one.

CI should gain a lint step now that it is green. That was the other half of #4.

---

## 2026-07-26 — Three bars, and the rule that separates them

Must-fix 1 and 2 turned out to be one modelling error seen from two sides: a
single `barbell` implement stood for every bar in the gym, so it was plates-only
(right for the counterbalanced Smith, wrong for the ~10kg EZ bar) *and* its ladder
started at 5, so no bar could be logged empty.

**The rule: count the bar when its weight is a fact, leave it out when counting it
would be a guess.**

- `ez_bar` — known ~10kg, so it is counted. Ladder starts at 10, the bar alone, and
  "preacher curl at 10kg" now means what he says it means.
- `barbell` — free Olympic bars here run 15-20kg and are unreliably marked, so the
  bar stays uncounted and a guess never enters the log. 0 means the empty bar.
- `smith_bar` — the carriage offsets the bar, so plates *are* the load and 0 is a
  real entry. This was the live bug: the empty Smith bar is his squat on-ramp, the
  one load he has explicit permission to use, and it recorded as 5kg of plates that
  were never on the machine.

`barbell` is **kept, not renamed** — plans and logs already naming it must keep
parsing. Which bar he picks up for a curl is recorded nowhere, so both are offered
rather than inferred; guessing is how the basis got ambiguous in the first place.

⚠ This changes `gym-profile.json`, which is canonical and mirrored to the skill.
**Do not run `sync-skill-data` until the build is installed** — the skill's library
must never get ahead of the phone's.

*What would change this:* him confirming the free bar's actual weight, which would
move `barbell` into the counted column with the EZ bar.

## 2026-07-26 — `completedWithoutSets`, rather than blocking the state

Must-fix 3. `completed: true` with an empty `setsLogged` now exports
`completedWithoutSets: true`.

The tempting fix was to stop the state existing — refuse the tap, or derive
`completed` from the set count. Both are wrong. An exercise done without numbers is
still an exercise done, and refusing the tap does not recover the sets; it moves
the loss somewhere quieter, which is exactly what happened the first time (the work
went into `notes` as prose). The state is legitimate. What was missing is that the
Log never *said* so, while progression reads `setsLogged` and saw nothing.

Derived at export, never entered — it costs the lifter nothing, per the standing
rule that a field is harvested rather than asked for.

## 2026-07-26 — Motion is declarative, because the compiler will not allow otherwise

The log-set pop was written first as a shared value driven from the commit handler.
`reactCompiler` rejects that: a shared value read by `useAnimatedStyle` cannot then
be written. Rewritten as a custom `entering` animation keyed on the logged-set
count, so there is no value to write — it starts at 1.16× and settles to 1, a pop
rather than an entrance, because the number is already on screen and only changing
meaning.

Set promotion is a `LinearTransition` spring on the Hero block and the receipt row.
Without it the next set teleports into the slot and the done set vanishes and
reappears as a chip elsewhere; the spring is what makes them read as one object
moving. Everything is `undefined` under `useReducedMotion()`, which leaves layout
instant rather than merely slower.

**Two items from §5 are now moot.** The weight-slider snap described a draggable
thumb, and the Rung ladder has none — it is taps and `±`, where instant *is* the
correct feedback for a discrete ladder. Ambient drift died with Tide's gradient.

## 2026-07-26 — The last Material screens, and md3.ts is gone

`history`, `import`, `dialog` and `error-boundary` moved to Rack, which left
`src/theme/md3.ts` and `use-theme.ts` with no importers. Both deleted: 233 lines,
and with them the dead `motion.*` tokens and the unused top half of the type scale
that §10 listed as debt. The redesign did not so much clear that debt as delete the
file it lived in.

Two boundaries worth remembering, because both fail *silently* — invisible
elements, not errors:

1. **`Modal` is a separate native root.** The CSS variables `ColourwayProvider`
   paints do not cross it, so `Dialog` re-applies the palette inside. Anything else
   that ever renders in a Modal must do the same.
2. **`ErrorBoundary` renders outside `ColourwayProvider`** — deliberately, so a
   throw inside the provider is still caught. It therefore paints its own default
   palette. A screen whose whole job is working when other things have failed
   cannot depend on a context.

## 2026-07-27 — The day picker clips on short screens: shrink, not overflow

Found on a second, smaller device, after the four sheet bugs were confirmed fixed
there. The day strip's cards were cut off along their bottom edge.

`ScrollView`'s base style is `{ flexGrow: 1, flexShrink: 1 }` — both, always,
whatever you pass. `DaySelector` had overridden `flexGrow` to 0 (so it would not
split the screen with the exercise list) and left `flexShrink` at 1. RN Views
default to `flexShrink: 0`, so on a screen tall enough for the column there is
free space and nothing shrinks — but once header + strip + list overflow, the two
ScrollViews are the *only* children that can give, and the strip gives. A
horizontal ScrollView has no vertical scroll to absorb a vertical squeeze, so the
lost height comes straight off the cards.

Fixed by pinning `flexShrink: 0` on the strip. The list below it scrolls, which
makes it the right child to take the squeeze — shrinking a scroll view costs
nothing but a shorter viewport.

The general rule, since this is the second geometry bug from the same family: a
`ScrollView` is elastic in both directions by default, and the axis it scrolls is
the only axis where that elasticity is free. Pin the cross axis.

Limit worth knowing: if header + strip alone ever exceed the screen, the list is
squeezed to nothing and the strip overflows off the bottom instead of clipping.
No device we have is close, and clipping-vs-overflow is not worth a scroll
container to fix pre-emptively.

## 2026-07-29 — Gym profile and movement library stay in the app

The AI work made this look like an obvious offload: the profile and the library are
reference data, the skill already holds its own copy of both, and `sync-skill-data.js`
exists only to stop the two copies drifting. Moving them server-side would delete the
script and the drift with it.

Decided against, for now. The offload buys one thing — a single source of truth for
data that changes every few weeks — and costs a network dependency on the two pieces
of data the app cannot render a single screen without. The app works offline today
because everything it needs is compiled into it. Making the library remote means it
has to be cached locally and readable at cold start with no network, which is the
whole caching problem imported to save a manual sync step that takes seconds.

The friction is real and this does not fix it: expanding the library stays build →
install → sync the skill, in that order, and the two copies can still drift between
those steps.

**What was adopted instead:** every consumer reads the profile and the library through
one module boundary rather than importing the data directly. Bundled JSON sits behind
it today. This is the part worth keeping whichever way the storage question goes — it
is what makes "state management" and "how do we test components" answerable now
instead of after the AI work, because the answer stops depending on whether those
reads are synchronous. If the offload ever happens it is one implementation swap, not
a sweep through every consumer.

Revisit if the library starts changing weekly, or if the person model (bodyweight,
goals, limitations — currently prose in the skill's `SKILL.md`) moves into the app,
since that is genuinely user data and has no business being compiled in.

## 2026-07-29 — The exercise sheet is `@gorhom/bottom-sheet`, hosted at the root

The sheet was hand-rolled, and that was never a decision — every other dependency
question in this file got argued (`expo-router`, `expo-haptics`, `expo-sharing`,
`expo-clipboard`, and nine packages undeclared), but the sheet simply got built.
This entry is the argument it never had, made after it produced its fourth bug.

**The test is returns, not abstinence.** "No random libraries" was never the rule;
the rule is that a dependency earns its place by capability. `expo-sharing` earns it
because Android file sharing needs a `content://` FileProvider URI. By that test the
sheet is a library's job, because the bugs it kept producing were not app logic —
they were coordinate bugs, and the same one twice:

1. Sized from the window, when it lives above a native tab bar. Cost both exits.
2. Keyboard inset measured from the window bottom, when its own bottom edge was
   already a tab bar above that. Cost the notes field.

That is OS knowledge, and it moves: Android edge-to-edge (SDK 54+) stopped resizing
the window on keyboard open and started laying an inset over the app, which is what
invalidated the original approach. Nothing strategic was being kept by owning it.
This is explicitly **not** the `expo-router` argument — that one is about leaving the
Expo ecosystem, and dep-tree weight is beside the point there. Separate axes.

**Hosted at the app root, not in the screen.** The migration alone did not fix the
keyboard: gorhom computes `offset.bottom` from `WINDOW_HEIGHT - (pageY + height +
StatusBar.currentHeight)`, and under edge-to-edge that fudge overshoots, so the sheet
lifted by a full keyboard height instead of keyboard-minus-tab-bar and opened a gap
with the day list showing through. The same window-vs-container mistake, now inside
the library.

Prompted by his question — "do we need to see the navbar when the sheet is open?" —
the answer was to stop having a container that is not the window. `BottomSheetModal`
plus `BottomSheetModalProvider` above `NativeTabs` makes the sheet's container the
full window, so `offset.bottom` is zero by construction and there is nothing left to
measure wrongly. The tab bar sits under the sheet. Three bugs, one cause, removed
rather than corrected.

**Two things about `@gorhom/portal` worth knowing before touching this tree:**

1. It is **not** `createPortal` — no such thing exists in React Native. Children are
   re-rendered at the *host's* position, so they see the context available at the
   provider, not at the `<ExerciseSheet>` call site. Mounted above `StoreProvider`,
   `HeroCard` throws immediately. Every provider the sheet consumes must sit above
   `BottomSheetModalProvider`. It is currently `ColourwayProvider → StoreProvider →
   BottomSheetModalProvider → Shell`.
2. Because it is a React portal and not a native `Modal`, the palette variables *do*
   cross it — unlike `Dialog`, which has to re-apply them. Same mechanism, opposite
   outcome, for the reason in (1).

**Six constants died with the hand-rolled version** — `PEEK 96`, `MIN_SHEET 180`, two
`Math.max(320, …)` floors, `DISMISS_AFTER 110`, `DISMISS_VELOCITY 900` — replaced by
one ratio and `topInset`. They were all tuned on one device. This is why "make the app
responsive" and "stop hand-rolling the sheet" were the same task and not two: the
magic numbers *were* the hand-rolled sizing model.

**What survived, because it was never the sheet's fault:** the pager's measured page
width (the 3px border makes the viewport 6px narrower than the window, and pages sized
to the window drift 6px per page), and drag-on-the-handle-only. The latter matters
more now — every exercise is mounted at once, so N `BottomSheetScrollView`s register
with the gesture coordinator, and `enableContentPanningGesture={false}` keeps those
registrations feeding keyboard handling only, never arbitration.

**What would change this:** wanting off Expo entirely does *not* touch this — gorhom
is not an Expo package and ships no native code, so it survives that migration intact.

---

## 2026-07-30 — Font scaling: buttons grow, the ± keys and rung labels cap

**Decided:** system font scaling stays on everywhere (`allowFontScaling` is never
turned off). Fixed-height *text buttons* become `min-h-*` plus padding and grow.
Three controls cap their multiplier instead, and the cap is derived from the box in
`ui/type-scale.ts` rather than picked.

Prompted by `review_doc` general #3 — "a11y is good, but we have a bunch of buttons
like View on YT, rung image, that might not scale well." They don't. Android's font
setting reaches 2×, RN applies it to every `Text` by default, and this design
language paints fixed 48dp boxes with 3px borders, so the text grows and the box
doesn't. Nothing in the app set `maxFontSizeMultiplier`; only `exercise-sheet` read
`fontScale` at all.

**Growing is the default because it costs nothing at 1×.** `h-14` → `min-h-14 py-3`
is the same 56dp until the text needs more, so LOG SET, EXPORT, IMPORT, TRY AGAIN,
MAKE ACTIVE, DELETE and the dialog actions are pixel-identical today and simply get
taller for someone who asked for bigger type. Twelve buttons, no visual change.

**Capping is for controls whose geometry *is* the control.** The ± keys are painted
at exactly 48dp because that is the minimum touch target (`hit-slop.ts`) — growing
them past the thumb they were sized for trades a tap you can land for type you can
read, on a control operated mid-set with tired hands, where a mis-hit silently logs
the wrong weight. The rung labels sit in a fixed 56dp track above ticks whose
*heights* encode current/marked/plain; the label growing eats the ticks, and the
ticks are the display. The import screen's round `i` is a circle, and a circle that
grows on one axis stops being one.

**A cap is a real accessibility cost, so it is arithmetic, not taste.**
`maxFontScaleIn(availableDp, fontPx, lineBox)` returns the largest multiplier whose
line box still fits, and returns `undefined` — no cap at all — when that is 2× or
more. Which is why the sheet's ✕ is untouched: 31dp of content for a 14px glyph
derives to 2.2×, so it already survives the largest setting the OS offers and
capping it would take something away for nothing. The three that do cap derive to
1.75 (± keys), 1.45 (rung labels) and 1.7 (the `i`). Tests hold a floor at 1.3 — if
a box ever shrinks enough to push a cap below the setting people actually use, that
is a geometry bug to fix in the box, not a number to lower in the file.

**What would change this:** a decision that the ladder should be sized from
`fontScale` rather than fixed — which is the same shape as the "make the app
responsive" work (general #2) and would delete `RUNG_LABEL_SCALE`, not adjust it.
The `h-14` track and `h-full` tick columns are the hand-rolled sizing model here,
exactly as the six dead sheet constants were, and the same argument applies.
Deliberately not attempted in this change: it is the one control where a layout
regression is silent and expensive, and it wants a device, not a test.

---

## 2026-07-30 — The sheet's pager mounts lazily and never unmounts

**Decided:** a `HeroCard` renders only for the current page and its immediate
neighbours, and once a page has been revealed it stays revealed for the life of the
sheet. Windowing *down* — unmounting what leaves the window — was rejected.

Prompted by `review_doc` general #8: "the time b/w clicking on an item and the card
animation triggering can be decreased. The app is not that functional to feel this
heavy." He was right about the cause being weight rather than the animation.
`exercise-sheet.tsx` already said so in a comment and then did nothing about it: the
pager mapped every exercise in the day to a mounted card, each with an SVG figure, so
opening one lift paid for five to eight.

**Never unmounting is the whole design, not a shortcut.** `HeroCard` holds state the
store does not: the weight and reps dialled in but not yet logged, and rows added
with "+ Add set". A conventional window would throw those away when you swiped two
exercises off and back, which is a silent data loss in the middle of a set — the
exact failure mode [[lazy-user-design-law]] exists to prevent. Growing the set costs
one mount per exercise actually visited, which is what it would have cost anyway,
only spread across the session instead of paid up front.

**One either side, not two.** A swipe moves exactly one page, so the second neighbour
cannot be reached without passing through the first and giving it an animation's
worth of time to mount. The multi-page case is the segment bar, and there the reveal
happens *before* the `scrollTo` rather than on settle, so the page being scrolled to
already has a card in it when the animation lands.

**The pages themselves are unconditional.** Only their contents are. `pagingEnabled`
snaps to multiples of the viewport, so a page that came and went would move every
offset after it — the same class of bug as the 6px border drift already documented
above.

**What would change this:** an exercise count large enough that even the containers
cost something, which a day's plan will never reach. If `HeroCard`'s uncommitted
state ever moves into the store, the never-unmount half stops being load-bearing and
a real window becomes available.

---

## 2026-07-31 — What the component tests are allowed to fake

**Decided:** `jest.setup.js` mocks third-party native boundaries only, never our own
code, and `renderWithProviders` supplies the real providers in `_layout.tsx`'s order
rather than letting each test file grow its own wrapper.

Prompted by `review_doc` general #10 — "I would prefer a standard way of testing all
the components." The standard existed and reached almost nothing: it only covered
components needing the palette and nothing else, so `HeroCard` was the only component
with tests while the sheet, the ladder and the dialog had none.

**Four things genuinely cannot run under Jest**, and each is a library reaching for a
native module: `AsyncStorage`, gesture-handler's `install()`, `BottomSheetTextInput`
(reads sheet keyboard context), and `BottomSheetScrollView` (builds a Reanimated
scroll handler; worklet plumbing is not installed). All four are stubbed. **Nothing
of ours is**, which is the line that matters — mocking our own components is how a
suite reaches 100% green while the screen is broken, the exact failure these tests
exist to close.

**Both sheet swaps give up sheet behaviour and keep rendering.** Keyboard-aware
focus reporting and scroll-position arbitration are gone; what a sheet puts on screen
and when is not. That is the right side of the line, because gesture arbitration and
keyboard insets are precisely the two things this environment cannot answer honestly
— they belong on a device, and [[device-testing-lesson]] is what happens when that is
forgotten.

**Provider order is copied, not invented.** gorhom's portal re-renders children at
the *host's* position, so anything the sheet consumes must sit above
`BottomSheetModalProvider` in the test wrapper exactly as in the app; get it wrong
and `HeroCard` throws on a context that is plainly present. `SafeAreaProvider` needs
explicit `initialMetrics` because the native measurement never arrives, and without
it every inset read throws a message that names the provider rather than the metrics.

**A behavioural test is only as good as its falsification.** The sheet's mounting
tests were confirmed by reverting the window to mount every page and watching three
of the four fail — the fourth stays green because it asserts about pages, not cards.
An assertion that has never been seen to fail is a guess.

**What would change this:** `StoreProvider` is still deliberately absent, because
components take data as props and reach into the store only for actions. If a
component ever needs real store *state* to render, that is the signal to add it here
rather than to mock deeper.

---

## 2026-07-31 — Leave Expo, starting with haptics and the router

**Decided:** remove `expo-haptics` outright — not replace it — and replace
`expo-router` with React Navigation. Both on one branch.

This reverses the 2026-07-25 entry above, and the reversal is about the *goal*, not
about new facts. That entry weighed each module on whether it earned its place while
staying on Expo. The goal is now to be off Expo, which changes what "earns its place"
means: a module that is one thin file over a native API is no longer a fair trade if
the platform underneath it is the thing being left.

**Haptics is deleted, not swapped.** The 07-25 entry defended it against RN's crude
`Vibration`, and that comparison still holds — which is exactly why there is no
replacement. Trading `expo-haptics` for `react-native-haptic-feedback` would move
the dependency without moving off anything. 16 call sites across 8 files are simply
gone.

**What this costs, stated plainly:** logging a set is now silent. The pop-in on the
weight number in `hero-card.tsx` becomes the only confirmation the set landed, which
is noted at that comment. If the silence turns out to matter mid-session, that is a
real finding and the answer is a native module, not a return to Expo's.

**The router is a spine replacement, and that was always true.** In SDK 57
`expo-router` no longer sits on React Navigation — it ships its own
`standard-navigation`, and `@react-navigation/*` is not installed at all. So this is
adopting a different stack: new deps, a rewrite of `src/app/`, and losing
`typedRoutes`. React Navigation 7 answers the last one on its own: the static API
infers screen and param types from the navigator config via module augmentation of
`RootNavigator`, with no codegen step.

**A cost found the hard way, worth recording so it is not rediscovered:** the tab bar
today is already native, via `expo-router/unstable-native-tabs`, which resolves icons
from platform *symbol names* (`fitness_center`). `react-native-bottom-tabs` has no
equivalent on Android — `tabBarIcon` goes through `Image.resolveAssetSource`, so an
icon must be an image source. `react-native-vector-icons` covers this with
`getImageSourceSync`, which rasterises a font glyph at module scope. Component-based
icon libraries cannot be used here, and neither can this app's own
`components/diagrams` SVGs, for the same reason: the native bar mounts nothing.

**What would change this:** deciding to stay on Expo after all. Then none of it is
worth doing — `expo-router`'s native tabs are strictly less work than the
alternative, and the haptics were fine.

---

## 2026-07-31 — The tab navigator uses the dynamic API, not the static one

**Decided:** build the tab navigator with `<Tab.Navigator>`/`<Tab.Screen>` and
recover route types by declaring `ReactNavigation.RootParamList`, rather than using
React Navigation 7's static `createNativeBottomTabNavigator({ screens: … })`.

The static API is the one worth wanting: it infers screen and param types straight
from the config, which is what replaces `expo-router`'s `typedRoutes` with less
machinery and no codegen step. It cannot be used here for a concrete reason. A
static config is evaluated once at module scope, and the tab bar takes its
background, indicator and tint colours from the colourway — which lives in React
context and does not exist at module scope. Freezing the bar's colours would break
Court/Chalk and the light/dark switch, which is a real feature losing to a typing
convenience.

Declaration merging gets the types back:

```ts
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootTabParamList {}
  }
}
```

That types `useNavigation` and `navigate` app-wide without any caller annotating
itself, so `navigation.navigate('Import')` is checked against the real route list.

**What would change this:** the tab bar no longer needing runtime colour. If the
colourway ever collapses to a single palette, the static API becomes strictly
better and this should be revisited.

---

## 2026-07-31 — A local declaration for `react-native-vector-icons`, not `@types`

**Decided:** hand-write `vector-icons.d.ts` declaring the one entry point the app
imports, instead of installing `@types/react-native-vector-icons`.

The library ships Flow types. The DefinitelyTyped package exists but is pinned at
**6.4.18 against a 10.3.0 library** — four majors behind, and predating
`getImageSourceSync`, which is the entire reason the dependency is here. A stale
declaration that compiles is worse than no declaration: it type-checks calls
against an API that is not the installed one, and the failure surfaces at runtime
on a device rather than in CI.

The local file declares exactly `MaterialIcons.getImageSourceSync` and nothing
else. Widening it to `any`, or adding icon sets nobody imports, would give back
the same false confidence.

**What would change this:** `react-native-vector-icons` shipping its own TypeScript
types, or DefinitelyTyped catching up to v10. Then delete this file — do not keep
both.
