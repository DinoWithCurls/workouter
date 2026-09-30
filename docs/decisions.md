# Decisions

Choices that were argued once and shouldn't be re-argued from scratch. Each entry
says what was decided, why, and — where it matters — what would change the answer.

**This file is not a planning doc.** The convention elsewhere is implement → one
line in `RELEASES.md` → delete the doc. This one persists: a plan describes work
that stops existing once it's done, a decision keeps applying afterwards.

**Oldest first** — entries are appended, so the newest is at the bottom.

**Direction since 2026-09-28 (his ruling; see the last entry).** The planner is an agent: a
model with tools over the backend's store that plans the week. Entries before that date that
design a one-shot prompt, a context builder, pairs of days, or moving planning decisions into
code are the record of a retired approach, not direction. Where one conflicts with the
2026-09-28 entry, that entry wins.

**Pruned 2026-08-01.** Entries whose decision is now plainly visible in the code, or
that argued about files since deleted, were removed. What's left is the reasoning
that does not survive in the source. Full history is in git.

---

## 2026-07-25 — What the remaining Expo modules are worth

Superseded for `expo-router` and `expo-haptics` — see *"Leave Expo"* below. Kept for
the modules still installed, because each one's argument comes back the moment it is
next on the chopping block.

- **`expo-sharing`** — RN core `Share` handles text/URL, but Android file sharing
  needs a `content://` FileProvider URI, which is what `expo-sharing` plus
  `enableFileSharing` sets up. Without it, Share-file dies and only Copy JSON is left.
- **`expo-clipboard`** — RN core `Clipboard` warns it is extracted and slated for
  removal, pointing at `@react-native-clipboard/clipboard`: another third-party dep.
- **`expo-system-ui`** — zero imports, and kept anyway. Unlike the others it is a
  direct dep only, so removing it genuinely removes the native module. It backs
  `"userInterfaceStyle": "automatic"`; the risk of dropping it is a white flash or a
  wrong root background in dark mode. **Closed 2026-07-29** — it has run on two
  phones and an emulator in both schemes with no flash reported. Removing it later
  would be a fresh decision needing its own reason.

**Corollary from the same cleanup:** declare what you import, don't declare what you
don't. `expo-file-system` was being imported by `lib/export.ts` while undeclared,
resolving only through Expo's hoisting. Undeclaring a package is not removing it —
most of them stay on disk as transitive deps — so the win is an honest manifest, not
bundle size.

---

## 2026-07-25 — Pure decisions live in `store/`, components wire them up

**Decided:** the editing rules live in `store/set-editing.ts` and are tested there;
components hold no logic worth testing.

The original card fused both. Extracting the state machine rather than splitting the
JSX was the bet that presentation would be rewritten and the rules would not.

**The bet paid, and that is why this entry stays.** When the accordion died and the
Hero card replaced it, `set-editing.ts` needed **zero changes** to serve a completely
different card shape — `commitDecision`, `removeDecision`, `valueAt`, `canRemoveRow`
and `isRowChecked` all transferred as-is. That was the stated test of whether the
extraction drew its line in the right place.

The two subtlest rules, which had no tests before the extraction: logging an extra
row must stop it counting as extra (or the row count grows on every fill), and
removing a row drops *all* pending edits because row indices shift underneath them.

*What would change this:* a component needing real store **state** to render. Today
they take data as props and reach into the store only for actions.

---

## 2026-07-26 — `rungWindow` returns a short list rather than a fixed count

The Rung ladder needs a stretch of the rack, not a single step.

The decision inside it: **when the ladder runs out, the window comes back shorter.**
The alternative — keeping the count fixed by borrowing extra rungs from above — was
rejected twice over. It slides the current rung off the centre of the control, so the
ladder stops meaning what it looks like; and at the bottom of the rack it would draw
ticks below the lightest dumbbell in the gym, inventing weights, which is the exact
class of fiction `snapToRung` exists to prevent.

**Both ends clamp, not just the bottom.** `prevRung` stops at `rungs[0]`, and `cardio`
has `beyondStep: 0` so `nextRung` stands still too. A loop trusting either to keep
moving would emit duplicates and draw three ticks over one rung.

*What would change this:* a rung ladder rendered as a scrolling track rather than a
fixed row of ticks. Then a fixed count buys stable layout and this argument weakens.

---

## 2026-07-26 — Rack's hard shadow is a sibling View

`shadowOffset`/`shadowRadius` and Android's `elevation` both blur, and elevation gives
no way to switch the blur off. A blurred shadow reads as glass — the previous design
language we left because it had no dark mode. Drawing the shadow as a solid offset
rectangle behind the panel is the only way to get the same hard edge on both
platforms, and the only way it can take its colour from the palette rather than from
black at an opacity.

Also: border **width** is written `border-[3px]`, not a `border-ink` key in
`tailwind.config.js`. That key collides with the `ink` colour name — `border-ink`
would mean both "3px" and "ink-coloured", resolving by rule order.

---

## 2026-07-26 — Three bars, and the rule that separates them

A single `barbell` implement once stood for every bar in the gym, so it was
plates-only (right for the counterbalanced Smith, wrong for the ~10kg EZ bar) *and*
its ladder started at 5, so no bar could be logged empty.

**The rule: count the bar when its weight is a fact, leave it out when counting it
would be a guess.**

- `ez_bar` — known ~10kg, so it is counted. Ladder starts at 10, the bar alone.
- `barbell` — free Olympic bars here run 15-20kg and are unreliably marked, so the bar
  stays uncounted and a guess never enters the log. 0 means the empty bar.
- `smith_bar` — the carriage offsets the bar, so plates *are* the load and 0 is a real
  entry. This was the live bug: the empty Smith bar is his squat on-ramp, the one load
  he has explicit permission to use, and it recorded as 5kg of plates that were never
  on the machine.

`barbell` is **kept, not renamed** — plans and logs already naming it must keep
parsing. Which bar he picks up for a curl is recorded nowhere, so both are offered
rather than inferred; guessing is how the basis got ambiguous in the first place.

⚠ This changes `gym-profile.json`, which is canonical and mirrored to the skill.
**Do not run `sync-skill-data` until the build is installed** — the skill's library
must never get ahead of the phone's.

*What would change this:* him confirming the free bar's actual weight, which would
move `barbell` into the counted column with the EZ bar.

---

## 2026-07-26 — `completedWithoutSets`, rather than blocking the state

`completed: true` with an empty `setsLogged` exports `completedWithoutSets: true`.

The tempting fix was to stop the state existing — refuse the tap, or derive `completed`
from the set count. Both are wrong. An exercise done without numbers is still an
exercise done, and refusing the tap does not recover the sets; it moves the loss
somewhere quieter, which is exactly what happened the first time (the work went into
`notes` as prose). The state is legitimate. What was missing is that the Log never
*said* so, while progression reads `setsLogged` and saw nothing.

Derived at export, never entered — it costs the lifter nothing, per the standing rule
that a field is harvested rather than asked for.

---

## 2026-07-26 — Three fields the log must never quietly drop

`draft.notes`, `draft.romVariant` and `restSeconds` are **exported in the log JSON**
and read by the coach. When the accordion was replaced they were nearly left behind as
"the old card still carries them", which stopped being true the moment it was deleted.

`notes` matters most: it is where a time-pressure substitution gets recorded, and it is
the only field that captures what actually happened when the plan wasn't followed.

Any future container swap must check parity against the exported schema, not against
the screen.

---

## 2026-07-26 — Motion is declarative, because the compiler will not allow otherwise

The log-set pop was first written as a shared value driven from the commit handler.
`reactCompiler` rejects that: a shared value read by `useAnimatedStyle` cannot then be
written. Rewritten as a custom `entering` animation keyed on the logged-set count, so
there is no value to write — it starts at 1.16× and settles to 1, a pop rather than an
entrance, because the number is already on screen and only changing meaning.

Set promotion is a `LinearTransition` spring on the Hero block and the receipt row.
Without it the next set teleports into the slot and the done set vanishes and
reappears as a chip elsewhere; the spring is what makes them read as one object moving.
Everything is `undefined` under `useReducedMotion()`, which leaves layout instant
rather than merely slower.

The same constraint decided sheet dismissal: a scroll-position-aware drag needs a
shared flag written by each page's scroll handler and read by the pan gesture, and
`reactCompiler` rejects both halves under `react-hooks/immutability`. **The linter
surfaced this, it did not decide it** — putting the drag on the header removes the
ambiguity instead of resolving it per-frame, so a downward drag on the card can never
be a dismiss that was meant as a scroll.

---

## 2026-07-26 — Two boundaries that fail silently

Both produce invisible elements rather than errors, which is why they are written down:

1. **`Modal` is a separate native root.** The CSS variables `ColourwayProvider` paints
   do not cross it, so `Dialog` re-applies the palette inside. Anything else that ever
   renders in a `Modal` must do the same.
2. **`ErrorBoundary` renders outside `ColourwayProvider`** — deliberately, so a throw
   inside the provider is still caught. It therefore paints its own default palette. A
   screen whose whole job is working when other things have failed cannot depend on a
   context.

---

## 2026-07-27 — A `ScrollView` is elastic in both directions; pin the cross axis

The day strip's cards were being cut off along their bottom edge on a smaller device.

`ScrollView`'s base style is `{ flexGrow: 1, flexShrink: 1 }` — both, always, whatever
you pass. `DaySelector` had overridden `flexGrow` to 0 and left `flexShrink` at 1. RN
Views default to `flexShrink: 0`, so on a tall enough screen nothing shrinks — but once
header + strip + list overflow, the two ScrollViews are the *only* children that can
give, and the strip gives. A horizontal ScrollView has no vertical scroll to absorb a
vertical squeeze, so the lost height comes straight off the cards.

Fixed by pinning `flexShrink: 0` on the strip. The list below it scrolls, which makes
it the right child to take the squeeze — shrinking a scroll view costs nothing but a
shorter viewport.

**The general rule:** the axis a `ScrollView` scrolls is the only axis where its
elasticity is free. Pin the cross axis.

---

## 2026-07-29 — Gym profile and movement library stay in the app

The AI work made this look like an obvious offload: both are reference data, the skill
holds its own copy, and `sync-skill-data.js` exists only to stop the two drifting.

Decided against, for now. The offload buys a single source of truth for data that
changes every few weeks, and costs a network dependency on the two pieces of data the
app cannot render a single screen without. The app works offline today because
everything it needs is compiled in. Making the library remote means caching it locally
and reading it at cold start with no network — the whole caching problem imported to
save a manual sync that takes seconds.

The friction is real and this does not fix it: expanding the library stays build →
install → sync the skill, in that order, and the copies can still drift between steps.

**What was adopted instead:** every consumer reads the profile and the library through
one module boundary rather than importing the data directly. Bundled JSON sits behind
it today. That is the part worth keeping whichever way storage goes — it makes "state
management" and "how do we test components" answerable now, because the answer stops
depending on whether those reads are synchronous. If the offload ever happens it is one
implementation swap, not a sweep through every consumer.

*Revisit if:* the library starts changing weekly, or the person model (bodyweight,
goals, limitations — currently prose in the skill's `SKILL.md`) moves into the app,
since that is genuinely user data and has no business being compiled in.

---

## 2026-07-29 — The exercise sheet is `@gorhom/bottom-sheet`, hosted at the root

The sheet was hand-rolled, and that was never a decision — every other dependency
question got argued and the sheet simply got built. This is the argument it never had,
made after its fourth bug.

**The test is returns, not abstinence.** "No random libraries" was never the rule; a
dependency earns its place by capability. The sheet's bugs were not app logic, they
were coordinate bugs — sized from the window when it lives above a native tab bar, and
keyboard inset measured from the window bottom when its own bottom edge was a tab bar
above that. That is OS knowledge, and it moves: Android edge-to-edge (SDK 54+) stopped
resizing the window on keyboard open and started laying an inset over the app, which is
what invalidated the original approach.

**Hosted at the app root, not in the screen.** The migration alone did not fix the
keyboard: gorhom computes `offset.bottom` from `WINDOW_HEIGHT - (pageY + height +
StatusBar.currentHeight)`, and under edge-to-edge that overshoots. Hosting
`BottomSheetModalProvider` above the tab bar makes the sheet's container the full
window, so `offset.bottom` is zero by construction and there is nothing left to measure
wrongly. Three bugs, one cause, removed rather than corrected.

**Two things about `@gorhom/portal` to know before touching this tree:**

1. It is **not** `createPortal` — no such thing exists in React Native. Children are
   re-rendered at the *host's* position, so they see the context available at the
   provider, not at the `<ExerciseSheet>` call site. **Every provider the sheet
   consumes must sit above `BottomSheetModalProvider`.** Get this wrong and `HeroCard`
   throws on a context that is plainly present. `src/test-utils.tsx` mirrors the order
   for the same reason.
2. Because it is a React portal and not a native `Modal`, the palette variables *do*
   cross it — unlike `Dialog`, which has to re-apply them. Same mechanism, opposite
   outcome, for the reason in (1).

**Six constants died with the hand-rolled version** — `PEEK 96`, `MIN_SHEET 180`, two
`Math.max(320, …)` floors, `DISMISS_AFTER 110`, `DISMISS_VELOCITY 900` — replaced by
one ratio and `topInset`. All were tuned on one device. This is why "make the app
responsive" and "stop hand-rolling the sheet" were the same task: the magic numbers
*were* the hand-rolled sizing model.

**What survived, because it was never the sheet's fault:** the pager's measured page
width (the 3px border makes the viewport 6px narrower than the window, and pages sized
to the window drift 6px per page), and drag-on-the-handle-only.
`enableContentPanningGesture={false}` keeps every mounted `BottomSheetScrollView`'s
gesture registration feeding keyboard handling only, never arbitration.

*What would change this:* nothing in the Expo migration — gorhom is not an Expo package
and ships no native code, so it survives that intact.

---

## 2026-07-30 — Font scaling: buttons grow, the ± keys and rung labels cap

**Decided:** system font scaling stays on everywhere (`allowFontScaling` is never
turned off). Fixed-height *text buttons* become `min-h-*` plus padding and grow. Three
controls cap their multiplier instead, and the cap is **derived** from the box in
`ui/type-scale.ts` rather than picked.

**Growing is the default because it costs nothing at 1×.** `h-14` → `min-h-14 py-3` is
the same 56dp until the text needs more, so twelve buttons are pixel-identical today
and simply get taller for someone who asked for bigger type.

**Capping is for controls whose geometry *is* the control.** The ± keys are painted at
exactly 48dp because that is the minimum touch target — growing them past the thumb
they were sized for trades a tap you can land for type you can read, on a control
operated mid-set with tired hands, where a mis-hit silently logs the wrong weight. The
rung labels sit in a fixed track above ticks whose *heights* encode
current/marked/plain; the label growing eats the ticks, and the ticks are the display.

**A cap is a real accessibility cost, so it is arithmetic, not taste.**
`maxFontScaleIn(availableDp, fontPx, lineBox)` returns the largest multiplier whose
line box still fits, and returns `undefined` — no cap at all — when that is 2× or more.
Which is why the sheet's ✕ is untouched: it derives to 2.2×, so capping it would take
something away for nothing. Tests hold a floor at 1.3 — if a box ever shrinks enough to
push a cap below that, it is a geometry bug to fix in the box, not a number to lower.

*What would change this:* sizing the ladder from `fontScale` rather than fixed, which
would delete `RUNG_LABEL_SCALE` rather than adjust it. The `h-14` track and `h-full`
tick columns are the hand-rolled sizing model here, exactly as the six dead sheet
constants were.

---

## 2026-07-30 — The sheet's pager mounts lazily and never unmounts

**Decided:** a `HeroCard` renders only for the current page and its immediate
neighbours, and once a page has been revealed it stays revealed for the life of the
sheet. Windowing *down* was rejected.

**Never unmounting is the whole design, not a shortcut.** `HeroCard` holds state the
store does not: the weight and reps dialled in but not yet logged, and rows added with
"+ Add set". A conventional window would throw those away when you swiped two exercises
off and back — silent data loss in the middle of a set. Growing the set costs one mount
per exercise actually visited, which it would have cost anyway, spread across the
session instead of paid up front.

**One either side, not two.** A swipe moves exactly one page, so the second neighbour
cannot be reached without passing through the first and giving it an animation's worth
of time to mount. The multi-page case is the segment bar, and there the reveal happens
*before* the `scrollTo` rather than on settle.

**The pages themselves are unconditional.** Only their contents are. `pagingEnabled`
snaps to multiples of the viewport, so a page that came and went would move every offset
after it — the same class of bug as the 6px border drift above.

*What would change this:* `HeroCard`'s uncommitted state moving into the store. Then
the never-unmount half stops being load-bearing and a real window becomes available.

---

## 2026-07-31 — What the component tests are allowed to fake

**Decided:** `jest.setup.js` mocks third-party native boundaries only, never our own
code, and `renderWithProviders` supplies the real providers in the app's order rather
than letting each test file grow its own wrapper.

**Four things genuinely cannot run under Jest**, each a library reaching for a native
module: `AsyncStorage`, gesture-handler's `install()`, `BottomSheetTextInput`, and
`BottomSheetScrollView`. All four are stubbed. **Nothing of ours is** — mocking our own
components is how a suite reaches 100% green while the screen is broken.

**Both sheet swaps give up sheet behaviour and keep rendering.** Keyboard-aware focus
reporting and scroll arbitration are gone; what a sheet puts on screen and when is not.
That is the right side of the line, because gesture arbitration and keyboard insets are
precisely the two things this environment cannot answer honestly — they belong on a
device. Green CI answers "does this run", never "is it the right size and reachable".

**A behavioural test is only as good as its falsification.** The sheet's mounting tests
were confirmed by reverting the window to mount every page and watching three of the
four fail. An assertion that has never been seen to fail is a guess.

*What would change this:* `StoreProvider` is still deliberately absent. If a component
ever needs real store *state* to render, that is the signal to add it here rather than
to mock deeper.

---

## 2026-07-31 — Leave Expo, starting with haptics and the router

**Decided:** remove `expo-haptics` outright — not replace it — and replace `expo-router`
with React Navigation.

This reverses the earlier "stay on Expo" reasoning, and the reversal is about the
*goal*, not new facts. That argument weighed each module on whether it earned its place
*while staying on Expo*. The goal is now to be off Expo, which changes what "earns its
place" means: a module that is one thin file over a native API is no longer a fair trade
if the platform underneath it is the thing being left.

**Haptics is deleted, not swapped.** RN's crude `Vibration` is genuinely worse, which is
exactly why there is no replacement — trading `expo-haptics` for
`react-native-haptic-feedback` would move the dependency without moving off anything.
16 call sites across 8 files simply gone.

> **Closed 2026-08-01, on device.** The silence is fine: *"I am getting enough visual
> cue to understand that something happened. I have to see where I am pressing anyway."*
> The pop-in on the weight number is sufficient confirmation. This is settled — do not
> reopen it as a native haptics module.

**The router is a spine replacement, and that was always true.** In SDK 57 `expo-router`
no longer sits on React Navigation — it ships its own `standard-navigation`. So this is
adopting a different stack, not unwrapping a layer.

**A cost found the hard way:** the tab bar was already native via
`expo-router/unstable-native-tabs`, which resolves icons from platform *symbol names*.
`react-native-bottom-tabs` has no equivalent on Android — `tabBarIcon` goes through
`Image.resolveAssetSource`, so an icon must be an image source.
`react-native-vector-icons` covers this with `getImageSourceSync`, which rasterises a
font glyph at module scope. Component-based icon libraries cannot be used here, and
neither can this app's own `components/diagrams` SVGs: the native bar mounts nothing.

**Still on Expo, each removable individually:** `expo-sharing`, `expo-clipboard`,
`expo-file-system`, `expo-splash-screen`, `expo-status-bar`, `expo-system-ui`,
`expo-font`. None is a coupling.

---

## 2026-07-31 — The tab navigator uses the dynamic API, not the static one

**Decided:** build the tab navigator with `<Tab.Navigator>`/`<Tab.Screen>` and recover
route types by declaring `ReactNavigation.RootParamList`, rather than React Navigation
7's static `createNativeBottomTabNavigator({ screens: … })`.

The static API is the one worth wanting: it infers screen and param types straight from
the config. It cannot be used here for a concrete reason. A static config is evaluated
once at module scope, and the tab bar takes its background, indicator and tint colours
from the colourway — which lives in React context and does not exist at module scope.
Freezing the bar's colours would break Court/Chalk and the light/dark switch, which is a
real feature losing to a typing convenience.

Declaration merging gets the types back, so `navigation.navigate('Import')` is checked
against the real route list without any caller annotating itself.

*What would change this:* the tab bar no longer needing runtime colour. If the colourway
ever collapses to a single palette, the static API becomes strictly better.

---

## 2026-07-31 — A local declaration for `react-native-vector-icons`, not `@types`

**Decided:** hand-write `vector-icons.d.ts` declaring the one entry point the app
imports, instead of installing `@types/react-native-vector-icons`.

The library ships Flow types. The DefinitelyTyped package exists but is pinned at
**6.4.18 against a 10.3.0 library** — four majors behind, and predating
`getImageSourceSync`, which is the entire reason the dependency is here. A stale
declaration that compiles is worse than no declaration: it type-checks calls against an
API that is not the installed one, and the failure surfaces at runtime on a device
rather than in CI.

The local file declares exactly `MaterialIcons.getImageSourceSync` and nothing else.
Widening it to `any` would give back the same false confidence.

*What would change this:* the library shipping its own types, or DefinitelyTyped
catching up to v10. Then delete this file — do not keep both.

---

## 2026-08-01 — `global.css` needs its own declaration now

`App.tsx` imports `./global.css`, and the declaration that made that legal came from
`expo/types`, reached via `expo-env.d.ts` — a file **expo-router's codegen owned**.
Nothing generates it now, so `tsc` failed on the side-effect import.

Declared locally in `nativewind-env.d.ts` instead of re-adding a generated file to
`tsconfig.json`'s `include`. Worth recording because it is the shape of what leaving a
framework costs: not the feature you replaced, but the ambient scaffolding you did not
know it was providing. Expect more of these as the remaining Expo modules go.

---

## 2026-08-01 — Work merges to `dev` through the week; one build at the weekend

**Decided:** a long-lived `dev` branch off `main` collects work during the week.
`main` gets one merge and one EAS build at the weekend.

Builds are the scarce resource and the phone is the only place several classes of bug
are visible at all, so batching a week of changes into one build spends the slot on the
largest possible diff. The cost is that anything merged mid-week is unverified on device
until the weekend, which is acceptable because the emulator and the dev client cover
everything except geometry and native behaviour.

**Consequence for bug reports from the phone:** a fix does not ship the day it is
written. Fixes queue in `review_doc.md` against the next build rather than triggering
one — see the tab-transition flicker, reported 2026-08-01 and deliberately not fixed.

*What would change this:* a bug bad enough to make the installed build unusable
mid-week.

---

## 2026-08-06 — Plain context stays; no state-management library

**Decided:** `store.tsx` + `log.ts` stay as they are. Zustand/Redux/Jotai are not
adopted, and gen 9 is closed.

Judged on returns, not on principle. The four things a store library sells:

- *Escaping re-render cascades* — already bought. State and actions are separate
  contexts, and the actions are `useMemo(…, [])` reading state through refs, so their
  identity never changes. That is the same win `useStore(selector)` offers.
- *Selector subscriptions* — nothing to subscribe to. Four consumers exist in the whole
  app (`import`, `history`, `this-week`, `hero-card`); only `this-week` reads `draft`,
  the field that actually moves. `hero-card`, which re-renders on every stepper tap,
  touches only the actions context. Selectors optimise a fan-out this app does not have.
- *Devtools / time travel* — the one honest gain, worth ~nothing here: one user, one
  device, and the interesting state is already dumped verbatim by `buildLogJson`.
- *Taming derived state* — not in the store. It lives in `log.ts` as pure functions over
  `(plan, draft)`, which is the right place and the best-tested file in the repo. A
  store library would not touch it.

Against that, the migration cost is concrete: AsyncStorage hydration and the 250ms
debounced auto-save are hand-written against `useState`, and that code is what stands
between him and losing a logged session.

**The real cost is elsewhere.** `this-week.tsx` calls `buildLogJson` and
`findMissingDifficulty` in the render body, unmemoised — both walk the whole week, on
every stepper tap. That is two `useMemo`s (if React Compiler isn't already covering it),
not a dependency.

*What would change this:* a second screen starting to read `draft`, or the store gaining
remote state from the AI connection. Remote state brings cache invalidation, retries and
staleness — a genuinely different problem from what context is doing here.

---

## 2026-08-06 — `kneeSensitive` deleted; constraints become a stated problem

**Decided:** the `kneeSensitive` boolean is gone from `movement-library.json` (9
patterns), from the `MovementPattern` type, and `isKneeSensitive()` is deleted. The
skill's mirror is synced and its rules no longer mention the flag.

It was the last survivor of the per-joint boolean model — `kneeCaution` and `kneePain`
went in PR #4, and this one was kept only because its fate was parked in
`ai-connection.md` §2.6. Deciding it now: **a boolean named for one joint cannot be the
shape of a constraint model.** It hardcodes one person's body into a library that is
otherwise a set of facts about movements, and it can express neither a shoulder nor a
lower back nor "flares up some weeks and not others". Keeping dead data that reads as
authoritative to the next consumer is worse than either using it or removing it.

**What replaces it is a stated problem, not a flag.** The person says "my knee is off
this week"; the coach works around it and keeps working around it until they say they're
ready to go back to the normal track. That is §2.6's constraints-as-conversation, and it
is now the *only* plan for this — there is no structured fallback.

**What deliberately stays:** the knee *cues* on `leg_press`, `leg_extension`,
`goblet_squat` and the rest. A warning about deep knee flexion is a fact about the
movement, true for whoever is at the machine — the exact thing that belongs in a shared
library. The movement-library test now asserts those cues directly instead of asserting
the flag.

*What would change this:* nothing brings the boolean back. If the conversational model
proves unworkable, the replacement is still per-*person* constraint data, not a column
on the movement.

---

## 2026-08-06 — The tab transition is a JS slide, not a native fade

**Decided:** `disablePageAnimations` turns off the native tab transition, and the motion
is rebuilt in JS as a slide (`src/navigation/slide-scene.tsx`).

The native side offers exactly one transition, `MaterialFadeThrough`, and that cross-fade
*was* the white flicker — mid-fade both scenes sit at partial alpha and the window
background shows through. So the choice was never "fade or slide", it was "this fade or
something we build".

**Only the incoming screen moves.** Android's `setSelectedIndex` sets the outgoing scene
to `GONE` the instant the index changes, so there is no outgoing view left to animate
against. This is a slide-in over a static background rather than two screens travelling
together.

**`sceneStyle` is load-bearing here and was useless before.** The gap the incoming screen
opens is filled by the scene wrapper's background; without it that gap shows the window
background and the flicker returns in a new form. It works only because a translate
leaves the view fully opaque — the identical background could not survive the alpha fade
it replaced. That distinction is the whole lesson from three attempts at this bug.

**200ms, `Easing.out(Easing.cubic)`** — the same curve as `SHEET_MOTION`. One app, one
deceleration.

*What would change this:* wanting a true paired slide, where the outgoing screen travels
too. That needs the library's Kotlin patched to use `Slide()` instead of
`MaterialFadeThrough`, which is a native change and therefore a build — deliberately not
spent on this.

---

## 2026-08-06 — A movement and a station are different things

**Decided:** the two seated chest presses merge. They are one movement,
`seated_chest_press`, served by two *stations* — the pin-stack machine and the
plate-loaded one. `chest_press_machine` becomes a retired id that resolves to it.

`patternId` had been doing three jobs: naming the movement, naming the machine, and
deciding how to read the number. Week 3's data is what exposed it:

- Two chest presses, resolved by minting a second id.
- Two lat pulldowns on one id, one of them unnumbered — so the numbers are not
  comparable and nothing says so. His note, W3D1: *"Why is the number not comparable"*.
- Two guided squat frames: a counterbalanced Smith (bar ≈ 0) and a locked barbell
  (bar = 20kg, confirmed on the floor 2026-08-06). `gym-profile.json` cannot describe
  both, because bar weight lives on the *implement* rather than the machine.
- `seated_chest_press`'s own `spotIt` — *"this is the seated one, not a bench press you
  lie down for"* — is prose doing structural work.

**The model.** A *movement* is what the body does: name, diagram, cues, `romVariants`.
Gym-independent, and that is what the library already is. A *station* is a physical thing
in one gym; it carries the load basis and the bar weight, and several stations can serve
one movement. Numbers compare within a station and never across it.

**The test for a new id:** does the body do something different? Seated vs lying leg curl
— different hip angle, genuinely two movements. Pin-stack vs plate chest press — identical
movement, one id, two stations. This is why the merge is narrow: `machine_bench_press`
does *not* fold in, because you lie down for it.

**Why it comes before the database, not after.** A stateless proxy does not care about
this. A schema does — keying training history on today's `patternId` would permanently
encode that `chest_press_machine` and `seated_chest_press` are unrelated, which is exactly
what breaks multi-week context and therefore the monotony fix the database exists to
enable. Order: stations and lineage → proxy → DB → auth.

**A lineage map is owed regardless.** Weeks 1-3 are logged against ids the library no
longer has: `chest_press_machine`, `leg_curl`, `hip_adductor_abductor`.

*What would change this:* nothing about the movement/station split. The open part is
where stations live — `gym-profile.json` is bundled config today and stations are
per-person facts, so they are the same problem as the gym profile itself.

---

## 2026-08-09 — Config layering: there is no per-user equipment config

**Decided:** the equipment ladder is **global and shipped**. There is no per-user diff
layer, no rung editor, no gym config to sync. What is per-user is exactly two things: the
**person profile** and the **history**.

The 3kg dumbbell pair was the last candidate for a per-user override — it is the one rung
in `gym-profile.json` documented as unusual. His ruling closes it: *"Gyms do have a 3kg
special dumbbell. If they don't for some other user, they will take the ceiling or the
floor, and it won't matter much. At least we gave the option."* A rung that a gym lacks
costs a user one rounding step. A config layer to describe its absence costs a screen, a
sync path, a wire format and a migration — for a difference that cancels out on the floor.
This is [[commercial-gyms-are-alike]] applied to its last holdout.

**So the layers are three, not four:**

| Layer | Holds | Ships how |
|---|---|---|
| Movement library | patterns, cues, ROM variants, legal implements per movement | bundled, versioned with the app |
| Loading defaults | implement semantics, rung ladders, `beyondStep` | bundled, versioned with the app |
| Person | profile (body, goals, split, time budget, live constraints) + logged history | per-user, over the wire |

**The consequence for the API, and it is the useful one:** the server never sends
equipment or movement data. Both are build-gated anyway — `src/schema/index.ts` builds
`z.enum(IMPLEMENT_IDS)` and the `patternId` refine at *module scope*, and the diagram
registry is 72 SVG components compiled in and keyed by `patternId`. A layer that could
change the id set would have had to defeat both. A layer that only changes numbers was the
alternative, and it now does not exist either. So the id set is fixed at build time by
construction, not by discipline, and the app and server agree by shipping the same version.

**One file change falls out:** `gym-profile.json`'s `movements` map (which implements a
movement accepts) is a property of the *movement*, not of a gym, and belongs in the
movement library. The gym profile then holds only implement semantics and ladders.

*What would change this:* a user in a gym whose ladder is a different **shape**, not
merely missing a rung — pounds rather than kilos being the real case. That is a unit
problem, not a config-layer problem, and it would be answered by shipping a second ladder,
not by inventing per-user config.

---

## 2026-08-09 — API shape: the server reads user data, it is not sent it

**Decided:** the DB holds the person — profile and logged history, keyed by device ID.
Generation requests do **not** carry them. His ruling: *"As long as we offload the user
data to the DB as well — we do not need to send it on every request."*

This restores the 2026-08-06 ruling that the DB owns past weeks (the stateless-v1
shortcut considered on 2026-08-07 is declined) and it answers the token-growth problem
structurally rather than by compaction on the wire: history is ~1.7-2.2k tokens per logged
week and grows forever, so a request that carries it is a request that gets more expensive
every week you train. A request that carries a device ID does not.

**Endpoints, v1:**

| | | |
|---|---|---|
| `POST /v1/profile` | upsert the person | onboarding, and whenever a fact changes |
| `PUT /v1/weeks/:week` | upload or amend one logged week | idempotent overwrite; Upload is the boundary |
| `POST /v1/plan` | `{ deviceId, libraryVersion }` → `{ plan }` | the Generate Plan button |
| `GET /v1/health` | | |

`PUT` rather than `POST` for a week because amending is a real case — he corrected a Smith
load after the fact in week 3. One person, one device ([[device-id-identity]]) means
last-write-wins needs no conflict resolution.

**`libraryVersion` is the only guard that matters.** A server generating against a library
the app does not have would emit a `patternId` with no diagram. A mismatch is a refusal
that tells the app to update, never a best-effort plan.

**Prompt assembly and history compaction are server-side**, which is where they belong
given the server already owns the key, the prompt and the rules. The per-movement digest
(last numbers, trend, last two exposures) is derived there from stored logs.

**The client keeps its own copy of that lookup, and this is not duplication.** The
unplanned-exercise picker prefills recommended values from his last logged numbers, in the
gym, offline, mid-session. Same shape, different reason: the server's digest exists to
shrink a prompt, the client's exists because there is no network on the gym floor.

**The response is the existing `PlanSchema`**, so the import path is already built and
tested — a generated plan and a pasted plan arrive through the same validator. Paste-import
stays as the fallback when the backend is down.

*What would change this:* credentials arriving. Device ID as identity is what makes every
endpoint above safe without auth, and it is deferred, not free.

---

## 2026-08-11 — Shrinking the skill to fit a small model, and what that measuring found

**Context:** the plan is to run generation on `openai/gpt-oss-120b` via Groq rather than
Claude. Groq's free tier caps that model at **8K tokens per minute, which is fatal per
request** — a prompt over the line does not degrade, it fails. The skill as written could
not fit. This entry records what was cut, how it was verified, and how much of that
verification is actually worth trusting.

### What the tokens were actually in

The first useful result was that the intuition was wrong. Effort had gone into the prose
file; the prose file was the third-largest item.

| | approx tokens |
|---|---|
| `movement-library.json`, full | 10,011 |
| `SKILL.md` (v1) | 5,280 |
| one week's Log JSON | 4,530 |
| `gym-profile.json`, full | 1,370 |

**A single week's log plus v1's rules is ~9,800 tokens before a reference file is
attached.** The old skill was not "tight against" the ceiling; it could never have run.

### Three cuts, in order of what they returned

**1. Project the library down to what the generator uses — ~10,011 → ~674 tokens.**
Every pattern carries `spotIt`, `youtube` and a `cues` array. All three exist for the
exercise card, which the app renders from its own bundled copy. To *choose* a movement the
model needs `id` and `muscle`. Collapsing to `{muscle: {id: [implements]}}` also folds
`gym-profile.json`'s movement map in, so one ~674-token structure replaces both files
(~11,380). The implements block with its `rungs` and `basis` stays in full at ~604 —
that is the part the model reasons with.

**2. Delete what was duplicating a data file — ~5,280 → ~2,140 in `SKILL.md`.**
The whole "what each number means on the gym floor" section — dumbbells-are-per-hand, the
Smith bar, the EZ bar, pin stacks — was already sitting in `gym-profile.json` as
`implements[].basis`. It was not a rule that had drifted; it was the same sentences twice.
Same for the Confirmed/Ruled-out movement lists: `gym-profile.json`'s `movements` map
**is** the availability list. The rest of the cut was narrative justification (the week-1
misdiagnosis, the ten-new-names draft) and rules forbidding fields that no longer exist
(`kneeCaution`, `kneePain`, `kneeSensitive`) — negative space costing tokens to prohibit
what the schema already cannot express.

**3. Move the person out of the ruleset — into `references/user-profile.json`.**
The rules now read agnostically and take the person as data. Regenerating a week against
this file showed most of that data is inert: **goals, height, weight and training age
drove zero prescriptions.** Every load came from the logs — reps-vs-target, `difficulty`,
`notes`, `performedOrder`. The shoulder hold came from a logged note, not the profile's
injury entry; the choice of cable core over floor core came from *"did not want to do
this"* next to a dead bug.

**One profile field is load-bearing and is not derivable from logs: `excludedMovements`.**
A log cannot distinguish "withheld because it is dangerous for him" from "never came up".
Without it a model sees `deadlift` and `barbell_bench_press` in the gym profile, marked
available, and prescribes them to someone who trains alone. Keep the exclusions and the
split; the humane-sounding fields are the droppable ones.

### How it was tested

A blind regeneration. Week 4 was produced from the weeks 1-3 logs under the trimmed rules,
**with the existing week-4 plan deliberately unread until the candidate was written**, then
diffed. Objective checks ran first, by script rather than by eye: every `patternId` in the
library, every `targetWeightKg` on a real rung of its mapped implement, no excluded
movement prescribed, day sizes against the session budget, new-movement count against the
stated cap.

**Result:** candidate passed all objective checks. 17 of ~30 shared prescriptions matched
the real plan exactly, including both arriving independently at `lying_triceps_extension`
at 7.5kg as the replacement for the overhead extension that had locked up a shoulder.

Divergences were more useful than the matches. The candidate held `leg_press` at 70 where
the real plan went to 75 — and 75 was right, confirmed by it being trained successfully.
The cause was a genuine gap present in **both** versions of the rules: **rule 4 says when a
pain override fires and says nothing about how it clears.** A clean second exposure of the
same movement at the same load, with no pain, should retire the override. Without that
clause a single pain report parks a load indefinitely, which is the same downward ratchet
rule 1 exists to prevent, arriving by a different door. The trimmed skill did not cause
this; regenerating against a real week is what exposed it.

The reverse also happened: the real plan carried 6 new movements against its own cap of
2-3, and put 6 exercises on a weekday against a 5-exercise budget. The rules were being
under-followed in the direction of variety.

### Confidence: low, and specifically about the thing that matters

**The trim has not been tested against the model it was written for.** What ran was Claude
reading a shorter file. Claude reconstructs missing scaffolding from general training
knowledge; a 20B-class model is precisely the thing that cannot. The ~3,100 tokens cut from
`SKILL.md` were disproportionately *justification*, which is redundant for a strong model
and plausibly the only thing keeping a weak one on the rails.

Second contamination: the trim and the test were done in one session, so the regeneration
had the annotations that motivated the trim already in context. A cold run has none of that
steering.

- Trim is safe for a frontier model: **high (~85%)**, evidenced above.
- Trim is safe for `gpt-oss-120b`: **low (~30%), unmeasured.**

Nothing here should be read as "the rules are sufficient" until the second number is
measured. The honest summary is that the skill got 60% smaller, the references 89% smaller,
and one real rule gap was found — none of which is evidence about the target model.

*What would change this:* running both rulesets through `gpt-oss-120b` on the same logs and
diffing, scored by the objective checks above rather than by reading the output. That test
is now *possible* where it was not before — the projected references plus the trimmed rules
plus one compacted week's log is the first payload that fits under 8K at all. **The log is
now the largest single item**, which is independent confirmation of the compaction already
decided for the server in the entry above: the per-movement digest is not an optimisation,
it is what makes the request legal.

---

## 2026-08-11 — `workouter-api`: language, transport, and what the Log JSON actually needs

Design settled before any code was written, at his call — *"let's clear this before anything
gets written."* Milestone 1 (offline replay) is the seed of `workouter-api`, not a throwaway:
prompt assembly, the digest and validation are the server's core, and Express-equivalent
routes wrap them later.

### Go, and why the TypeScript argument collapsed

**Decided: Go.** The first argument for TypeScript was that `PlanSchema` could be shared
verbatim with the app so the two could never disagree about a valid plan. **He killed it in
one line: with two repos, Node needs a published package, a submodule, or a copy-plus-sync
script anyway** — which is what `sync-skill-data` already does for the library. TS's sharing
is not free, it is the same work wearing a different hat. That made the schema question
orthogonal to the language, and the language free to be chosen on its own merits.

Go wins those on: stdlib `net/http` covers all four endpoints, so the learning goes into the
language rather than a framework; it compiles to one static binary with no runtime to install
on a small EC2 box; and he already knows some, so the ramp is a revisit rather than a start.
Rust was more learning than four endpoints justify, FastAPI was the runner-up (Pydantic maps
almost 1:1 onto Zod), Elixir was built for concurrency this app does not have.

### GraphQL: no

Four endpoints, one client, one user, no over-fetching — the app wants the whole plan — and no
n+1. React Query is transport-agnostic, so it gains nothing there.

The interesting argument *for* it was that SDL plus codegen is a shared contract across Go and
TS. **That argument is now weaker than when it was first rejected.** It was rejected because
paste-import means the app must validate raw JSON that never came through GraphQL; he then
pointed out paste-import dies with the skill. The conclusion stands on the remaining grounds —
a resolver layer and gqlgen to serve one command and two writes — but the record should show
the strong version of the objection did not survive.

### Semantic rulings — the whole class, closed by decree

A *semantic* change is one where field name, type and presence are identical and only the
meaning of the number moves. No validator catches it; nothing fails; the number just quietly
means something else. Three had already happened here. **All three are now ruled, and the
loading-basis versioning previously proposed is dropped as unnecessary:**

- **The Smith stays as specified** — counterbalanced, plates are the whole load.
- **A horizontally-locked free bar is free-bar squats in essence.** It blocks fore-aft travel
  only because he cannot hold the weight on his shoulders otherwise. So it takes the `barbell`
  basis (bar not counted, `0` = empty bar), which makes his week-3 entry of `5` for
  2.5kg-a-side correct as logged. This also resolves the two-guided-squat-frames item in
  `review_doc.md`: they are different *implements*, not an unrepresentable machine.
- **Dumbbells are per-hand, always.**
- **`assist_stack` stays inverted.**

**The rule that outlives them:** if a field's meaning changes, rename it. That converts a
silent break into a loud one and costs nothing.

### Versioning: stamp, do not negotiate

Old data is *"not even a P2"* — it is one person's three weeks and he will accept safeguards
rather than guarantees. Combined with the rulings above, the whole versioning apparatus goes:
no min/max supported, no refusal logic, no migration framework.

What survives is one integer. **Stamp `schemaVersion`; never negotiate on it.** The reason is
narrow: a version cannot be applied retroactively to data already stored, and stamping costs
one field. `libraryVersion` continues to guard the `patternId` value set, which is the guard
that has actually earned its keep.

### What the Log JSON needs — measured over 74 exercise rows, weeks 1-3

| field | present | ruling |
|---|---|---|
| `patternId` | 74/74 | required |
| `setsLogged` | 74/74 (5 empty) | required |
| `difficulty` | 70/74 | required — drives progression more than the numbers |
| `performedOrder` | 53/74 | required — absent only on week 1, which predates it; the server cannot derive it |
| `notes` | 35/74 | optional, per exercise — carries every pain report |
| `implement` | 12/74 | **keep, and fix the export** — see below |
| `romVariant` | 0/74 | **keep** — working code, no prescribed movement has variants yet |
| `targetSets` / `targetReps` / `targetWeightKg` | 74/74 | **drop from the wire** — the server issued the plan and stored it |
| `completed` | 74/74 | drop — derivable from `setsLogged` vs `targetSets` |
| `completedWithoutSets` | 3/74 | replace with day-level notes, below |
| `bodyweightKg` | 0/3 weeks | no input exists — see below |
| `generalNotes` | 0/3 weeks | **move to the day** |

Eleven per-exercise fields become six. The targets drop only because paste-import is going
away: `schema.md` made them mandatory so a Log could be read standalone, and once the server
owns the plan it already knows them.

### Three findings from that audit that are app bugs, not schema questions

**1. `bodyweightKg` and `generalNotes` are plumbed with no last mile.** Schema, draft type,
`setWeekMeta` in the store (declared line 33, implemented line 212), and correct serialization
in `buildLogJson` — and **zero callers**. No screen can set either. They were planned, then
stalled on where they go and what they are for, and nothing failed because a missing optional
field looks like a week you skipped. **The skill's weight-trend rule has therefore never once
had data.** A coaching rule written against an input that does not exist.

**2. `implement` records only overrides, never the effective value.** The Hero card computes
`draft.implement ?? exercise.implement ?? defaultImplementFor(...)`, displays it, and throws
it away; `buildLogJson` writes the field only when the draft carries an explicit tap. Hence
12/74 — those twelve are the times he switched. **The other 62 rows are silent about what
their number means**, which is the semantic ambiguity above, arriving through the front door.
Fix: export the resolved value, not the override. Same for `romVariant`.

**3. Day-level notes are the missing counterpart to `coachNotes`.** The coach has a per-plan
channel to say what changed; he has no per-day channel to say what happened, only per-exercise
notes. So *"my forearms went during the triceps extension and I could not do the face pulls
either"* has to be smuggled onto an exercise record for work that never happened — or marked
complete, which is a lie. **`LogDay` gains `notes`; the week-level `generalNotes` goes.** Then
the aborted exercise carries its sets and a `couldn't complete` rating, the face pulls are
simply absent, and the day note says why. This keeps the unplanned-exercise picker cleanly
separate: the picker is *"I did something else"*, the day note is *"here is what happened."*

*Still open:* how the Go validator and the app's Zod validator are held to the same behaviour.
The proposal on the table is golden fixture JSONs — valid and invalid plans — that both test
suites read, so drift fails CI rather than reaching the phone. Not ruled on yet.

---

## 2026-08-31 — The first real call, and the caching correction

**Decided:** the numbers below are measured, not estimated, and are not to be
re-derived. Where they contradict `../workouter-api/docs/prompt-composition.md` or
`generation-architecture-review.md`, these win — both of those are bytes/4 throughout.

The call was made on the Mac through `workouter-api/cmd/server`. The 08-30 blocker is
permanent: `api.groq.com` is on neither of Claude's egress allowlists, so every real
call is his to run. It came back **413, `Limit 8000, Requested 9592`**, and the
rejection is the result.

**Measured:**

- **The trimmed week-7 request is 9,591 prompt tokens.** bytes/4 said 8,146, so the
  heuristic runs **18% optimistic** — ratio **1.177**. Two of six blocks are dense
  JSON, which is where it loses.
- **Admission is checked on `prompt + max_completion_tokens`, before the model runs.**
  Sweeping maxTokens 500 → 3000 moved `Requested` by exactly 2,500. So the gate is not
  "does the prompt fit", it is "does the prompt plus what you reserve fit". Leaving
  maxTokens unset reserves ~1 token.
- **Free tier on `openai/gpt-oss-120b`: 30 RPM, 8,000 TPM, 1,000 RPD, 200,000 TPD.**
  The daily budget was never the constraint — a six-call generation at ~33k tokens is
  16% of one day. The per-request gate is the only wall.
- **Rejections are free.** A 413 leaves `x-ratelimit-remaining-tokens` at full, so
  probing costs nothing. `POST /v1/probe` automates the sweep and states the finding.
- **History growth, measured across weeks:** 1,785 tok through week 3, 2,186 through
  week 4, 2,510 through week 5. Capping at the **last 3 exposures per movement**
  plateaus it at ~1,700 and it stops growing. Three is not arbitrary: rule 3 needs two
  consecutive exposures and rule 4 clears on one, so nothing in `SKILL.md` looks back
  further than 2. Three is the requirement plus one spare.
- **Where the bulk is** (×1.177 of the bytes/4 table): rules 2,892 · person 2,411 ·
  history 2,510 · library 1,204 · ladders 481 · task 28.
- **The six orphaned `patternId`s appear only in weeks 1–2.** Library ↔
  `gym-profile.movements` are now perfectly aligned in both directions — the forward
  cleanup landed; the old log rows were not remapped. With history capped to the last
  three weeks they leave the prompt on their own. Lineage is a migration decision and
  insurance against the *next* rename, not a live defect.

**Corrected: prompt caching was retired for the wrong scope.** Groq documents automatic
prefix caching on this model — 2h TTL, 50% discount, no code change — and **cached
tokens do not count towards rate limits**. The 08-30 reasoning is right about the
weekly path (cold cache every time) and wrong about the multi-turn path, where turn N+1
shares its prefix with turn N and lands seconds later. Multi-turn retrieval is therefore
**affordable**, and the argument against tools on token grounds does not survive.

**Consequence, and it is a real constraint:** prompt block order is load-bearing. A
cache hit is a prefix match, so stable content goes first, volatile last, and nothing
dated or week-numbered may appear early. The existing order is already correct and now
has to stay that way on purpose.

**The argument that should have been leading, and was not:** more context makes the
output *worse*, not just dearer. Chroma's context-rot study across 18 models finds
degradation with input length on simple tasks, and that a single topically-related
distractor measurably lowers accuracy — focused ~300-token inputs near-perfect against
~113k inputs materially degraded. For any single decision inside our 9,591 tokens, most
of the prompt is distractors: 46 movement histories where a push day touches twelve,
`retiredIssues` prose, design notes addressed to a human. **Cutting the prompt is a
quality intervention that happens also to be a cost one.** Sources are in
`../workouter-api/docs/context-management.md`.

**What is still true and was not disturbed:** retrieve data, send rules whole. Rules 3
and 4 are cross-cutting, and a rule the model did not think to fetch fails *silently*
where a movement it failed to fetch fails loudly. Rules may be stored as rows for
versioning; they are assembled server-side, never requested by the model.

**What this did not settle: the model has still never written a week.** Milestone 1 is
exactly where it was. Step 2 bought numbers, not a verdict.

*What would change this:* a paid tier removes the 8,000-per-request gate entirely and
makes most of the above moot — the free path is a stated goal, so the gate stands until
that goal changes. A different model changes every number.

---

## 2026-09-01 — The database is authoritative, and loads compare across stations

Two rulings that were owed, both his, both amending earlier entries rather than
adding to them.

**Decided: the DB is the authoritative copy.** This amends the 2026-08-09
config-layering ruling, which said the equipment ladder is global and shipped and only
the person and the history travel. The ladder and the movement library now live in
Postgres and the app's bundled copy is downstream of it, not a peer. The
`sync-skill-data` drift that ruling was protecting against is answered by direction,
not by absence: there is one source and one flow out of it.

**What makes that safe is the second half: changes to `movements` and `implements` are
additive, never modificative.** New movements and new rungs get appended; existing rows
are not rewritten. Under that constraint a stale bundle in the app can only be
*missing* something new — it can never be *wrong* about something old — so the app
lagging the DB is a non-event rather than a correctness bug, and `libraryVersion` stays
a monotonic guard. Reducing what the app bundles is a follow-on question, opened once
the DB is real, not a precondition.

**Decided: the movement/station distinction does not reach the schema.** This amends
the 2026-08-06 entry — the movement/station *model* stands and the merge it performed
stands, but its line *"numbers compare within a station and never across it"* does not
survive contact with how he actually trains. The end goal is the plates. If 30kg on the
pin stack is heavier than 30kg on the plate-loaded machine, he does less that day and
that is the correct outcome, not a measurement error. He used machine 1 because machine
2 was taken; the progress is not gone. Loads are therefore keyed on the movement, and a
station is not a column, a table, or a per-set field.

**The consequence to price, and it is small but real:** rule 1's ratchet and the
`clearsWhen` on a pain entry both compare loads across time, and a station switch now
injects a drop that nothing can distinguish from a regression. The live entry reads
*"the same movement is logged twice at the same or higher load with no pain"* — a
station switch that lowers the load means that condition never fires and the issue
parks the load, which is the exact failure `openIssuesNote` was written to prevent. The
fix is in the clearing rule, not the schema: clearing keys on **pain-free at
reps-in-range, or his say-so**, and does not require load monotonicity.

*What would change this:* a second person, or a second gym. Both rulings hold because
there is one trainee on one floor, and the load a station implies is his to judge in
the moment.

---

## 2026-09-01 — A load drop is information about the ladder, not about him

**Decided:** a load that comes down is read three ways, and only one of them is about
his body. His taxonomy, stated 2026-09-01:

1. **Drop, and he names an issue.** Doing less because of a physical problem. Rule 4
   applies: hold, do not increase, prefer a gentler variant.
2. **Drop, and he says hold.** He wants to own this rung before the next jump.
3. **Drop, no reason given.** Same handling as 2. The plan probably got confident about
   a ladder jump and gave him more than he could take.

**What separates them is the note, not the number.** The classifier runs once at
ingest: a body part named → pain; "hold" or silence → consolidate. Silence is legal
input and must stay legal — the design does not get to demand a reason.

**The two have different scopes, so they live in different places.** Pain is reported
against a *body part*, crosses movements, arrives as prose and has to be resolved once
and stored — that is `issues`, and it is the table that cannot be derived. Consolidation
is one movement at one rung, mechanical, computed at ingest — that is ladder state, not
an issue.

**Consolidation exits through rule 3.** Logged at that load, reps in range, not rated
hard, twice → the next exposure advances. No new rule, and no parked load: the
two-exposure gate already is the exit condition.

**This retires the station problem for good.** A station switch produces exactly
scenario 3, and the handling of scenario 3 — work this rung properly — is harmless. So
the 2026-09-01 station amendment needs no further mechanism, and `clearsWhen` must stop
requiring the load to come back *higher*: clearing keys on pain-free at reps-in-range,
or his say-so.

**A drop is not the only shape this takes.** What matters is prescribed versus actual
across the sets, and the *slope* of it: 15/12/10 is ordinary fatigue and stays inside a
correct prescription, 15/8/5 is a collapse. Week 5 day 3's `leg_press` at 80kg is the
worked example, and it is why the app needs to surface **"could not complete"** — the
log schema already carries `completed`, so this may be a UI gap rather than a schema
change.

*What would change this:* nothing in the taxonomy — it is his report of his own
training. The open part is whether repeated *silent* drops on one implement are
evidence its rung spacing is too wide, and at seven weeks with one trainee there is not
enough data to say. Record the events; do not build the inference.

## 2026-09-04 — Build locally first; the schema exists; `completed: false` is answered

Three things settled in one session, and only the third is interesting.

**Deployment is not on the critical path, and does not get to be.** The milestone is a
question — has the model ever written a week — and no server answers it. Local Postgres
in Docker Compose, `DATABASE_URL` as the only configuration, no branch anywhere on
"am I local". That last part is what makes deploying later a configuration change rather
than a rewrite, and it is the entire deployment cost paid up front. The eventual host
stays open; when it is time, managed Postgres beside whatever runs the binary beats one
EC2 box, not because EC2 is hard but because owning backups of the only copy of seven
weeks of training history is a real cost and a managed snapshot is not.

**The schema is written and the six orphaned patternIds are dropped, not mapped.**
`leg_curl`, `hip_adductor_abductor`, `chest_press_machine`, `incline_walk_cycle`,
`single_arm_dumbbell_row`, `dumbbell_romanian_deadlift` — all confined to weeks 1-2, all
inside the 3-exposure history cap, so a lineage table would earn its place only against
a rename that has not happened. `dbseed` prints every dropped row by patternId with
counts: a migration that silently discards part of week 1 is indistinguishable from one
with a bug. Append-only on `movements` and `implements` is enforced by a trigger, not by
discipline — it is exactly the rule that holds until the evening somebody fixes a typo
with an UPDATE.

**`completed: false` is reachable, and is written. The open question in
`generation-design.md` §12 is closed.** Seven rows across weeks 1-5 carry it. But the app
*also* writes `"couldn't complete"` as a fourth value of `difficulty`, six times — and in
**two of those six it left `completed` true**. Two channels for one fact, disagreeing in
a third of their overlap.

So the finding is not the one that was expected. The question was "is there a UI gap";
the answer is "there are two inputs and no rule about which wins". The migration stores
both as found — `completed` as logged, `could_not_complete` lifted out of `difficulty`
into its own column, and `completedWithoutSets` kept separate from both because
"finished, not counted" is neither. Reconciling them at migration would mean guessing
which one he meant, which is the judgment the store exists to keep out of the data.

`difficulty` is therefore three values, not four: an outcome is not a difficulty, and
leaving "couldn't complete" in that column means a session he could not finish has no
difficulty at all while looking as though it does.

*What would change this:* the UI settling on one channel. Until it does, the ingest
classifier must read both, and treat the disagreement as a fact about the input rather
than an error to resolve.

## 2026-09-06 — Phase 0 ran. Reasoning is cheap, caching is invisible, the enum leaves the prompt

First real measurements against `openai/gpt-oss-120b`. Raw run in
`workouter-api/runs/20260906-184100-probe0-phase0.json`. Three probes, all completed,
both reasoning calls finishing on `stop` rather than `length` — so these are
measurements and not floors imposed by `max_completion_tokens`.

**Reasoning costs almost nothing, and §15's first failure mode did not fire.** At
`reasoning_effort: low`, 70 completion tokens of which ~2 were thinking. At medium, 131
of which ~72. Against a 2,000 reserve. Week-at-once for agent 1 is therefore safe and
day-scoped stays dead — which is the one thing Phase 0 existed to decide.

Two things fall out that the probe's own findings block does not say. **The effort knob
is free**: medium costs 61 tokens more than low, so there is no budget argument for
staying at low and the choice is now purely about output quality. And **this is a floor,
not the number for the ledger**: the prompt was 140 tokens and the answer two sentences.
It establishes that this model does not think much before it speaks, which is the real
result. It does not establish what reasoning costs on a 5,500-token week generation, and
§5's reserve must not be cut to 100 on the strength of it.

**`prompt_tokens_details` is not reported at all — not zero, absent.** Two calls with a
byte-identical 9,884-byte prefix, sent back to back, and the field never appears. So
caching is unobservable from here. §1.2 already settled that a hit does not lower the
admission number; this settles the weaker question too. The stable-first block order is
not *wrong*, but it now earns nothing that can be measured or claimed, and the docs must
stop implying otherwise. Keep the ordering on the grounds that it costs nothing; retire
any sentence that says it buys headroom.

**Strict `json_schema` holds, and the enum can leave the prompt — but only the enum.**
The reply parsed, conformed, and every `patternId` came from the five-value enum. What
is genuinely decoder-guaranteed is the enum, the required fields and
`additionalProperties: false`. Inventing a `patternId` is now structurally impossible
and that instruction can come out of the rules.

What is **not** guaranteed is everything the schema does not express. Loads as multiples
of 2.5 and `targetReps` as a range are not in it — `targetReps` is `{"type": "string"}`
and the 2.5 constraint appears nowhere. The model returned 57.5, 60.0, 32.5 and "8-10"
because it was asked to in the prompt, which is compliance, not decoding. §6 must not be
read as "constrained decoding covers the output shape". The validator keeps everything
the schema cannot say, and this was one sample.

**The two-agent split survives, and the finding strengthens it rather than collapsing
it.** The question was asked directly: does cheap reasoning mean one call instead of
two. It does not, and the reasoning matters more than the answer.

§15's first failure mode was about *week-at-once*, not about the split. What it saved is
agent 1 deciding 33 slots in one request instead of six. It says nothing about whether
decisions and prose belong together. And the split was never load-bearing on the ceiling
anyway: §4 argues it on judgment versus voice — 255 tokens of decisions against 1,508 of
prose — and a merged call pays ~4,900 tokens of rules, ladders, library and history to
write sentences that need none of them. Cheap reasoning does not make that waste go away.

The two reasons that actually decide it are structural and both die in a single call.
**The validator runs between them**, on 255 machine-readable tokens, before a call is
spent writing prose about a week that is wrong. And **agent 2 must not be able to change
a number** — in one generation that guarantee cannot exist, because the pass that writes
"held at 57.5 because last week was easy" is the pass that writes the 57.5.

The cost is accepted with eyes open: admission counts `prompt + max_completion_tokens`
and TPM is 8,000 *per minute*, so ~6,900 and ~4,400 cannot share a minute and a week
takes more than 60 seconds of wall clock. A merged request would fit in one minute at
~7,950 — which is precisely the "at or over the gate" position §1 rejected for
day-scoped. A week is not latency-sensitive. Pay the minute.

The schema result lands asymmetrically and is a third argument for the split: agent 1's
255-token output can be schema-locked, enum and all. Prose cannot be constrained that
way. The half of the split that benefits from constrained decoding is exactly the half
that has a schema.

*What would change this:* re-measuring reasoning at agent 1's real prompt size. If
thinking scales with task difficulty enough to approach the 2,000 reserve, §5's ledger
tightens but the split is unaffected — it was never the thing holding the split up.

## 2026-09-07 — The store is six tables, not seventeen. Infrastructure grows with usage

`0001_init.sql` had seventeen tables. §7 of the design says five to seven. Nobody decided
the difference: the file was written without a toolchain, was never applied, and was never
read back against the design that authorised it. It was caught by asking, out loud, why the
number was so large — which is the only reason it was caught before `dbseed` ran and the
shape acquired dependents.

**The test a table has to pass is not "is it well-modelled". It is "what does it cost when
nothing writes to it".** A well-argued table nothing writes to is a permanent tax on every
schema change, every seed, and every reader trying to work out which tables matter. On that
test seventeen was indefensible, and the local justification in each comment was beside the
point: every one of them was individually right and collectively wrong.

**What normalisation buys, and whether we were collecting it.** Concurrent writes without
corruption; referential integrity across many writers; efficient queries whose shape is not
known in advance. This system has one user, one writer, no concurrency, ~74 logged exercise
rows, ~217 KB of JSON in total, and exactly one query pattern: build a prompt. We were
paying the whole price and collecting none of it. `dbseed` was **559 lines of never-compiled
Go to move 217 KB**, and that ratio is the finding.

**The cut, and what each removal turned into:**

- `plans`, `plan_slots`, `logs`, `log_exercises`, `log_sets`, `log_day_notes` → one `weeks`
  table, `(week, kind, source, doc jsonb)`. Six tables existed to shred a document that is
  written whole, read whole, and never queried across the grain — except by the context
  builder, which wants "the last 3 exposures of this movement". That is `internal/digest`,
  which already computes it from files, over 74 rows, in microseconds. An index is slower
  than the scan at this size.
- `day_kinds`, `drop_classes` → `CHECK` constraints. A lookup table whose values change only
  when the classifier changes is not data; the change was already a migration.
- `slot_intents` → `model.SlotIntents` in Go. Three rows of policy that only the generator
  reads. A constant does not need a foreign key: the code that reads it is the only code
  that can violate it.
- `movement_implements` → a `text[]` on `movements`. The relationship is read only ever in
  one direction, and 72 rows do not need a join table to answer it.
- `bodyweight_log` → deferred. `setWeekMeta` has been implemented with zero callers; the
  table comes back as `0002` the day the app sends a weight.
- `ladder_state` → deferred, and it was never fillable anyway: 107 of 122 logged rows do not
  say what implement their number means. Today it would be an empty table with a CHECK
  constraint on it. It returns with `issues`.

**`week_digests` survives, and the reason is provenance, not tokens.** It is the only table
in the schema where a row can be *wrong* rather than merely missing, which is exactly why it
needed a reason better than convenience. `drop_class` and `rep_slope` are the ingest
classifier's *judgements*, made once with the note in hand. Recomputing them at read time
would run the classifier inside every generation request, against a note that may have been
edited since; `digest_version` is what keeps a judgement made under an older rule
recognisable instead of silently trusted. The §8 growth-cap argument is real but is not what
carries it at week 5 — it is what carries it at week 40.

**`implements` stays a table** despite being nine rows, because `rungs` is validated against
on every prescribed load and it adds no write surface: seeded once, never written again. The
objection was to write coordination and seed complexity, and a read-only reference table
costs neither. Hitting a number is not a reason to hide data in jsonb.

**Documents are stored as bytes, not as a re-marshalled struct.** `load.WeekFiles` reads the
file; `model.Plan` and `model.Log` are used only to inspect it. A struct round-trip silently
drops every field the struct does not know about, and the fields those structs do not know
about are precisely the ones the app still owes — day notes, the effective implement. Stored
verbatim, they arrive the day the app sends them instead of being discarded on the way in by
a type written before they existed.

**The orphan report had to be rebuilt, and that is the one thing the cut cost.** The six
retired patternIds used to be dropped by a foreign key as a side effect of shredding. A jsonb
document has no foreign keys, so they are now found by an explicit validation pass in
`dbseed` and printed. The report was always the valuable part — a migration that silently
discards a fifth of week 1 is indistinguishable from one that has a bug — and it is now
produced deliberately rather than as a by-product.

**Timing is the whole reason this was worth doing today.** The schema had never been applied
and had zero dependents, so the rewrite cost one file. In three weeks it would have been a
`0002` plus a data backfill plus every query written against the old shape. The rule this
sets: *infrastructure grows when usage grows.* There is no second user, no concurrency and no
unknown query. When one of those becomes true, the table that answers it is a migration, and
migrations are cheap. Carrying it in advance is not.

*Found on the way:* `model.Implement` had no `Inverted` field, though `gym-profile.json` has
carried one since it was written. Every load of the profile silently dropped it, and any
progression logic reading it would have moved the assist stack the wrong way. Added.

*What would change this:* a second consumer of the store, a query the `weeks` grain cannot
answer without unpacking every document in Go, or logged rows in the tens of thousands. None
of the three is close, and each arrives as a migration rather than as a rewrite.

## 2026-09-07 — Every token figure was an estimate. The context builder counts them exactly, and asserts

Phase 3. `internal/prompt` now reads `internal/store`, projects the person, filters the
library, and asserts a per-block token ceiling that fails loudly. `go run ./cmd/budget`
is the command that prints the numbers; it exits 1 when a block is over.

**The measurement that changes everything: `×1.177 over bytes/4` is retired.** Every
figure in `generation-design.md` §2 and §5 came from that ratio, measured once on
2026-08-31 and then applied to prose, JSON and rendered tables alike. `internal/tokens`
counts with o200k_base — which is what `gpt-oss-120b` actually tokenises with, minus
special tokens that never appear in our payloads — and it was calibrated against the
real endpoint before it was trusted:

| payload | local o200k | groq `prompt_tokens` | delta |
|---|---|---|---|
| empty | 0 | 71 | +71 |
| `"hi"` | 1 | 72 | +71 |
| SKILL.md | 2,385 | 2,456 | +71 |
| the whole agent 1 prompt | 6,487 | 6,558 | +71 |

Constant to the token across four orders of magnitude. The local count is **exact** and
the chat template is a **fixed 71-token cost, not a rate**. Reproduce with
`go run ./cmd/budget -meter`.

So SKILL.md is **2,385**, not the 2,893 the ledger carried — the 09-06 review item is
closed, and neither of the two figures it asked us to choose between was right. The
overstatement runs 15-21% and it applies to every number in §2.

**Two more constants that only a real 413 could have taught us.** Admission — what the
TPM gate checks *before* the model runs — counts **74**, three more than the 71 that
comes back as `prompt_tokens`; the gate evidently counts the assistant turn prefix that
the billed count does not. Three tokens is nothing until it is the three that turn a
legal request into a free 413, which is exactly what happened while measuring. And
`response_format: {"type":"json_object"}` costs **27 prompt tokens**. Strict
`json_schema` costs the serialised schema instead and is unmeasured — do not assume it
is 27.

**The §5 ledger was not a budget. Three of its six "measured today" figures were
measurements of blocks that had never been written.** `person` was carried as "350
distilled (from 2,389)" while the builder sent the file whole; `ladders` as "~150 rungs
only" while the renderer sent the whole `basis` prose. The old agent 1 total of ~4,900
was not a measurement of anything that existed. **The first real assembly was 7,776.**
This is the same failure as the seventeen tables and as "62 of 74": a plan written into
a table, read back later as a measurement, and quoted for a week.

**What the builder now selects, and why selection is not trimming.**

- **`person`: 1,892 → 722.** Every key is either sent or dropped *with a reason in the
  code*, and an unruled key is an **error**. That last part is the price of selecting:
  passing the profile through raw meant a field the app started sending reached the
  model on its own, and selecting ends that. The drops are not summaries of his data —
  they are things addressed to whoever edits the file. `openIssuesNote` alone is ~230
  tokens of instructions on how to *write* an openIssues entry, sent every week to a
  reader that will never write one. The `text`, `handling` and `clearsWhen` of every
  live issue are sent **whole and unsummarised**: they are what holds his loads, and
  rule 4 is an override.
- **`library`: excluded movements are filtered out**, which is §6's "these four are not
  to be prescribed" becoming a guarantee instead of an instruction. 72 → 68.
- **`ladders`: 481 → 373**, by keeping the first two sentences of each `basis`. §2 named
  this block correctly a year ago. But the prose cannot simply go: "the weight of one
  dumbbell, not the pair" and "it goes DOWN as you get stronger" are the difference
  between a legal load and an absurd one. The strings are written definition-first and
  justification-second, so two sentences keep every semantic clause.
- **`history`: unchanged at cap 3, 1,872.** The cap is applied in SQL rather than by the
  renderer — a builder that assembles everything and then trims has already paid for
  what it discards.

**`history` IS a growth term, and §5 said it is not.** The cap bounds weeks *per
movement*; the block is (movements ever logged) × cap. 30 movements and 71 rows today;
the catalogue grows. The lever when the ceiling fires is cap 2 at 1,499 — priced, not
spent, because the argument for cap 3 is about what rule 3 needs and not about tokens.

**The ceilings were reset, and they no longer sum to 5,500.** The old table summed
exactly, which reads as design and was arithmetic: every block at its ceiling at once
is not a state this system has to survive. A per-block ceiling is an alarm about that
block's growth term; the total is asserted separately. `rules` keeps its 1,400 — it is
the one figure in §5 that was a *target* rather than a measurement, and a target does
not move because the measurement was wrong.

**Where agent 1 stands, and it is a good place: `rules` is the only thing between it
and a legal request.** The other five blocks total 4,099 against the 5,500 ceiling,
leaving 1,401, and the rules ceiling is 1,400. If `RULES_OF_CREATION.md` hits its
target, agent 1 fits with one token to spare and nothing else has to move.

## 2026-09-07 — Reasoning is not free. The 09-06 finding was a toy-prompt artefact, and its own exit condition has fired

The second thing owed from 09-06, measured at agent 1's real prompt (6,487 tokens):

| `reasoning_effort` | reasoning | content | `finish_reason` |
|---|---|---|---|
| low | **103** | 1,079 | `stop` |
| medium | **1,439+** | **0** | `length` |

At medium the model spent the entire 1,442-token completion budget inside the reasoning
block and never emitted a character of answer.

**Phase 0's two conclusions do not survive.** "Reasoning costs almost nothing" and "the
effort knob is free — medium costs 61 tokens more than low, so the choice is purely
about output quality" were measured on a 140-token prompt with a two-sentence answer.
At the real size, medium costs *at least fourteen times* low and the number is not
bounded by this measurement at all. The 09-06 entry named its own exit condition —
*"re-measuring reasoning at agent 1's real prompt size"* — and this is it firing.

**So the reserve stays at 2,000 and is not cut.** At low effort ~400 would do. At medium
we do not know the number, because measuring it needs a prompt small enough to leave
room for the answer, and that is Phase 4. Cutting the reserve to the low-effort figure
now would be reading a floor as a ceiling — the exact error 09-06 warned against, with
the evidence now pointing the other way.

**What is unaffected:** the two-agent split. §15's first failure mode was about
week-at-once, and the split was argued on judgment-versus-voice and on the validator
running between the two passes. Neither depends on what reasoning costs.

*What would change this:* a measurement of medium at a prompt that leaves room to
finish. That is the first thing to run after `RULES_OF_CREATION.md` lands.

## 2026-09-07 — The model has been handed the real context, and it wrote a week

Not the milestone. But the first time it has ever happened, and both halves of the
result are worth having. Run in `workouter-api/runs/20260907-184736-agent1-reserve-low.json`.

Six days, Push/Pull/Legs ×2, five exercises each, every `patternId` real, rep ranges
present, finished on `stop`. Structurally it is a week.

**It reads the history, and it reads it well.** This was checked against
`week_digests` rather than assumed, after a first pass through this entry asserted the
opposite and was wrong:

- `lat_pulldown` at **30** — his weeks 4 and 5, held.
- `incline_chest_press` at **7.5** — his week 5, held. That is the movement carrying the
  live front-shoulder recurrence, whose `handling` says *do not increase pressing*.
  It held it.
- No `leg_press` and no squat anywhere in the week, with a live knee-and-achilles
  override open. `leg_press` is also on `deferredInPractice`.

So the person block and the history block are doing their job, and the projection did
not cost the model the two things that most needed to survive it.

**Where it fails, every failure maps to a §6 item that code is supposed to own and does
not yet exist:**

- **Days 4-6 are byte-identical copies of days 1-3.** Verified by comparison, not by
  eye. No variety, no rotation. §6: candidates ranked by staleness *before the model
  sees them*.
- **Two loads are off-rung.** `bicep_curl` at 5.5 and `assisted_pullup` at 0, against
  ladders that start at 2.5 and 5. The 5.5 is his own week 1 log — the model echoed a
  number that is already off-rung in his history, which is a sharper argument for the
  validator than an invented number would have been. §6: the builder emits legal rungs
  and the validator rejects; neither exists.
- **No Saturday.** The schedule says 5 exercises on a weekday and 8 on Saturday; it
  wrote six identical weekdays. §6: the skeleton is built by code.
- **`seated_calf_raise` with an open achilles issue.** The `handling` names loaded ankle
  work explicitly. It read the pressing override and missed the ankle one.

And the reasoning block says why, in its own words: *"Use schema unknown but likely
like..."*. It guessed the output shape, because nothing gave it one.

**The reading: this is evidence for §6, not against the model.** Three of the four
failures are things the design has already ruled belong in code, and the run is what it
looks like when none of them has been built. It says nothing yet about whether a
non-Claude model can write a week as good as the one he trained — that needs the
skeleton, the rules, the schema and the validator, and the question stays open.

*Method note, and it is the point of the "how we work" rule:* the first draft of this
entry said the loads "ignore the history block entirely" and named one off-rung load.
Both were wrong, and both were caught by a two-minute query against `week_digests`
before the entry was committed rather than after. The query is the evidence; the
sentence was a guess.

## 2026-09-07 — The validator, pulled forward. Six real weeks calibrated it, and nine of the first eleven checks were wrong

Phase 6, built out of order. The running order is 3 → 4 → 5 → 6 and this jumps the
queue; the justification is that "can we test the week response" is answerable today
because the validator depends only on the store, which exists, and **not** on
`RULES_OF_CREATION.md` or on the skeleton. It also has six weeks of ground truth
sitting in the store that will never be cheaper to calibrate against.

`internal/validate` + `go run ./cmd/validate`. Every check is a query over the store or
over the person, never a judgement. What is deliberately **not** checked is whether a
load should have gone up — that is what §6 leaves with the model, and this project has
twice written code to read a training decision and twice deleted it the same day.

**The calibration rule earned its keep on the first run.** Ruled 2026-08-30 and carried
unused in `review_doc.md` ever since: *real week 4 is known-good, so a check that fails
it is a wrong check.* Week 4 failed **nine times**. All nine were wrong checks:

| the check said | the week said | what was actually wrong |
|---|---|---|
| `targetReps "15"` is not a range | he prescribes fixed counts constantly | a fixed count is legal; so is `"20 min"` and `"10 each side"`. **Empty** is the error |
| 6 exercises, budget says 5 | every week from 3 on runs 6 on leg day | `sessionBudget` is a budget, not a count. Warn, and only when over |
| 7 on Saturday, budget says 8 | four consecutive real weeks | under budget is never a fault |
| `elliptical` has no targetWeightKg | it is twenty minutes on a bike | a ladder of one rung and no step beyond it is not a ladder |
| `plank` has no targetWeightKg | it is a 30-second plank | an implement with a zero rung makes an absent load legal |
| week 5 `leg_press` 85 > 80 under a pain override | the plan was written **before** the issue was reported | rule 4 applies from the week the issue was reported, not retroactively |

That last one is the one worth keeping. `HeldAt` now carries `SinceWeek`, and the check
applies only to a plan for a later week. A validator that marks a week wrong for failing
to see the future would have rejected a week he trained successfully, and it would have
done it for a reason that reads plausible in the error message.

**After the fixes: weeks 3, 4, 5 and 6 pass clean.** Weeks 1 and 2 fail 10 and 8 times,
and every failure is understood: the six retired patternIds, which were retired *after*
those weeks were written, and **four genuinely off-rung loads in week 1** — `shrug` at
16, `bicep_curl` at 8, `hammer_curl` at 8, `overhead_triceps_extension` at 12, against a
dumbbell ladder that goes 2.5, 3, 5, 7.5, 10, 12.5, 15, 17.5, 20. Week 1 prescribed
weights this gym does not own. Nobody had ever checked.

**On the generated week it found everything a hand pass found, plus one thing it
missed:** `targetSets` is **0 on all thirty slots**. The model never emitted sets at all,
and reading the JSON by eye did not catch it. That is the argument for the validator in
one line.

It also reports the two shape deviations — `day` for `dayNumber`, `repRange` for
`targetReps` — as findings rather than swallowing them, because "the model invented its
own field names" is a fact about the reply, and it is exactly what strict `json_schema`
removes at Phase 5.

**Two things it deliberately does not catch, both correctly.** The generated week has
five exercises on Saturday against a budget of eight, and `sessionBudget` is warn-on-over
only — a threshold that would catch it would also have failed four real weeks. And
`seated_calf_raise` with an open achilles issue goes unflagged, because rule 4 is checked
against `observedOn` and nothing wider. `observedOn` lists only the movements **he**
reported it on; generalising from a body part to a list of movements is the
`kneeSensitive` boolean, deleted 2026-08-06, and it is `classify.Site`'s open bug. Both
of these are the skeleton's job (§6), not the validator's.

*What would change this:* the app exporting the effective implement. The rung check
currently accepts a load that lands on **any** implement the movement can use, because
107 of 122 logged rows do not say which one is meant. The check gets strictly sharper the
day that arrives, without changing shape — `e.Implement` is already the branch it takes
when present.

## 2026-09-07 — Phase 4. The rules are 1,087 tokens, written fresh, and agent 1 is legal

`workouter-api/RULES_OF_CREATION.md` exists. `go run ./cmd/budget` exits 0 for the first
time: 5,318 content + 74 overhead + 2,000 reserve = **7,392 against the 8,000 gate.**

```
block        bytes   tokens  ceiling    head
rules         4572     1087     1400     77%
person        2893      722      800     90%
library       3927     1064     1300     81%
ladders       1300      373      400     93%
history       4945     1918     2100     91%
task           555      151      500     30%
TOTAL        18204     5318     5500     96%
```

**It was written fresh and the writing proved why that was right, rather than merely
cheaper.** Of `SKILL.md`'s eight sections, five have no counterpart at all:
*Read before generating* is an act this reader cannot perform; *What may be prescribed*
is the filtered library arriving as a guarantee; *Output* is a different output, because
agent 1 emits no prose; *Never* is `internal/validate`; *Workflow* is a counter. What
crossed is `## Progression` and a shrunken *Variety and ordering* — and even the part
that crossed did not cross as text.

**Re-measured with `internal/tokens` before anything was cut against it.** §11's table
was `bytes/4 × 1.177` and every figure in it was 15-21% high. The real breakdown, from
`go run ./cmd/sections`, which now exists so the next person runs a command instead of
quoting a sentence:

| section | §11 said | measured |
|---|---|---|
| Progression | 1,072 | **885** |
| Read before generating | 432 | **372** |
| Variety and ordering | 370 | **295** |
| Workflow | 266 | **238** |
| What may be prescribed | 226 | **185** |
| Output | 189 | **157** |
| Never | 171 | **137** |
| (preamble, unlisted) | — | **116** |

`## Progression` is 885 in `SKILL.md` and **689** in `RULES_OF_CREATION.md`, at four rules
instead of five.

**Rule 5 is gone, and it is a data gap rather than an edit.** "Check `performedOrder`
before calling anything a regression" cannot be given to this reader, because
`performedOrder` is parsed into `model.LogExercise` and then stored nowhere: the digest is
week-grain and the history block never carries it. A rule whose evidence is not in the
prompt is a rule that cannot be followed. Recorded as an open item rather than quietly
dropped.

**Two facts moved out of the rules and into the blocks, which is where §11 says facts
live.**

1. **The output shape is in the `task` block.** The first generated week reasoned *"Use
   schema unknown but likely like…"* and emitted `targetSets: 0` on all thirty slots. The
   block now carries one line of example JSON with all five fields. 68 → 151 tokens
   against a ceiling of 500.
2. **The history block carries a legend.** `w5d2`, `xN`, `dropped` and `(asked N)` are
   compactions the reader had no way to decode, and decoding them is not judgment.
   1,872 → 1,918.

`cmd/budget` now reads `RULES_OF_CREATION.md`, with `-rules` pointing anywhere so the two
documents can be measured against each other. **`skill-v2/SKILL.md` is untouched.**

## 2026-09-07 — Item 12 ruled: two documents, one source of judgment

**They are independent documents for two readers, and they are allowed to diverge — but a
rule change is made in `SKILL.md` first.** Writing Phase 4 settled this the way the item
said it would.

- **`SKILL.md` is authoritative for the judgment.** It is the process that produces plans
  today, it is read by a Claude with a filesystem, and it is never edited by this project.
  A new training rule is argued and lands there.
- **`RULES_OF_CREATION.md` is authoritative for what agent 1 is told.** It is not a
  rendering of anything. Nothing derives it and nothing checks it against its ancestor.

**Divergence is legitimate and expected, in exactly three shapes**, all three of which
already occurred while writing it:

| shape | example |
|---|---|
| the evidence does not reach this reader | rule 5, `performedOrder` |
| code owns it, so stating it is worse than useless | *What may be prescribed*, *Never* |
| the reader's job is different | *Output* — agent 1 writes no prose at all |

So "re-derive by hand on every change" was never available: three of `SKILL.md`'s
sections have no legal image in the other document. What is owed instead is smaller and
enforceable — **when a rule in `## Progression` changes, carry it across or record which
of the three shapes stops it.** That register is this entry plus the table above; it does
not go in `RULES_OF_CREATION.md`, because that file is a prompt block and every line in
it is paid for on every request.

*What would change this:* a third consumer of the rules. Two hand-maintained documents is
a cost worth paying; three is a renderer.

## 2026-09-07 — `reasoning_effort: low` is not a bound, and a decided week is 1,192 tokens, not 255

Phase 4 was supposed to make the reserve measurable by leaving room for an answer. It made
it measurable and the answer is worse than the one it replaced.

**Four calls at the real prompt, same model, same effort, `reasoning_effort: low`:**

| prompt | max_completion | reasoning | content | finish |
|---|---|---|---|---|
| 6,484 (pre-Phase-4) | 1,439 | **103** | 255 | `stop` |
| 5,305 | 2,000 | **1,852** | 138 | `length` |
| 5,305 | 2,621 | **936** | 1,676 | `length` |
| 5,318 | 2,608 | **2,020** | 579 | `length` |

**`low` spans 103 to 2,020 tokens of reasoning on the same task.** The 09-06 retraction
said reasoning scales with difficulty; this says the variance at fixed difficulty is
larger than the whole reserve. A reserve is a number you provision against, and there is
no number here — 2,000 is exceeded by a single sample.

**`medium` spent 2,618 and had emitted nothing.** At a 5,318-token prompt the gate leaves
2,608 for the whole completion, so **medium cannot finish at any setting of the reserve
and is unusable on the free tier.** That closes item 6 of *Open 2026-09-07* with a
verdict rather than a number: it is not "unbounded and needs measuring", it is "there is
no room for it".

**And the decided week is five times what §4 assumed.** Real week 6, reduced to agent 1's
five fields: **1,192 tokens minified, 1,898 pretty-printed.** §4's "~255 tokens of
decisions" was measured off a reply that had been truncated at 255. The task block now
asks for compact JSON — no line breaks, no spaces — which is 15 prompt tokens buying ~700
completion tokens, and the one run that got furthest was still writing day 6 when it ran
out.

**So Phase 4 makes the request legal and does not make it reliable, and the two are
different claims.** 5,318 + 74 leaves 2,608; a week costs ~1,200 of that; reasoning has
been observed to take all of it. The lever is not the reserve and not the rules — it is
**asking for less per request.** Phase 5 already says "generate a day, then a week", and
this is the measurement that makes the day the unit rather than the warm-up: one day is
~200 tokens of output and a far smaller thing to reason about, against a prompt that is
already assembled.

*What would change this:* a paid tier, which moves the gate and makes all of this
arithmetic rather than design. Not spent, and not the point of milestone 1 — the question
is whether the model can write the week, not whether a bigger budget can hide the answer.

## 2026-09-15 — The judge had holes, the task handed over a slot to copy, and early weeks may be janky

A code review of both repos, and every item below was reproduced before it was fixed.

**The validator trusted what the model named.** Agent 1 names an implement on every slot,
and `rungOK` took the name at its word: one the gym does not have (`"cable"`) switched the
rung check off, and a real but wrong one passed any load its ladder happened to have —
`lat_pulldown` at 7.5 "on a dumbbell". Rule 4 compared against the week the reply claimed,
so a reply with no `week` turned the pain-override check off. Days numbered other than
1..N passed here and fail the app's import. A null load on a movement with a bodyweight
option (`walking_lunge`) was an error, and a generated week hit it. All fixed and tested:
a named implement must exist and suit the movement; the week comes from the caller and a
missing or wrong echo is a finding; with no week known anywhere every open issue applies;
pain ceilings are taken as of the week judged; a null load is judged on the implement the
slot is on.

**The task's output example was his real week 6 day 1** — `incline_chest_press`, 3 × 8-10
at 7.5 on a dumbbell, the movement under the live shoulder issue at its held load. A model
that copied the example and a model that read the history wrote the same slot, so "it held
the pressing load" stopped being evidence of anything. The shape is now placeholders.

**The rules asked for evidence the prompt never carried.** "Keep the implement his history
shows" — and no history line showed one, the rule-5 shape again. Migration `0005` adds
`week_digests.implement` (the log's, else the plan's) and history renders `@implement`
where it is not the movement's first listed one. 23 of 87 digests carry one.

**His ruling: weeks 1-3 are allowed to be janky, and the code follows the current
library.** The early library lacked information and had to break; someone starting now
starts on the current one and never meets that. So the calibration baseline is **weeks
4-6 clean**. Week 3 now fails once — its plan calls a Smith squat `barbell`, written four
hours before the 2026-07-26 split gave the Smith its own implement — and the check stays
strict rather than bending to it. Ingest reads history in today's library the same way: an
implement the movement can no longer use is stored as none (only that Smith squat).

*Found on the way:* the local database had been migrated from an uncommitted draft of
`0001_init.sql`, edited after it was applied, so `dbmigrate` refused every new migration.
It held only re-derivable data and was rebuilt from clean; all five committed migrations
now apply and match their files.

*What would change this:* a real week from 4 on failing a check — which, under the
calibration rule, would make the check wrong.

## 2026-09-15 — What was taken out for pain comes back

**Nothing brought it back.** Rule 4 says to substitute a gentler variant when pain shows
up, and the only thing that ends an override is a clean exposure — the same movement
logged again, same or higher load, no pain. A substituted movement is never logged again,
so its override never ends, and neither rulebook said when to try it again. Both writers
failed, in opposite directions:

- **The skill never brought them back.** `lying_triceps_extension` has been out since
  week 4 ("Wrists started hurting") with no issue entry anywhere. The six knee-dominant
  movements the old `kneeSensitive` flag covered were never prescribed in weeks 1-6 —
  including week 6, written the day after that flag's profile entry was retired.
  `overhead_triceps_extension` came back in week 6 only because Claude happened to pick it.
- **The API model brought them back at random** — leg extension, Bulgarian split squats,
  goblet squats, lunges, step-ups — straight into the open knee-and-achilles issue, whose
  own handling names "deep loaded knee flexion", "open-chain knee extension" and "driving
  off the toes". The validator flagged none of it; it checks only `observedOn`.

**His ruling, 2026-09-15, the return rule:** an exercise taken out for pain is due back once
no open issue covers that body part — at once if the issue has cleared, after two weeks
away if the pain was never written up. It returns one rung below the last load he lifted
without pain (the lightest rung if the history shows none), at most one returning exercise
a session, never first, with a note to stop if it hurts. That session is its clean
exposure; pain again and it is out again, and the two weeks start over.

**Carried:** `RULES_OF_CREATION.md` has the rule. Its evidence reaches the prompt as an
`OUT FOR PAIN` list — movements whose last logged week carries a note that mentions pain
and that no plan has prescribed since, with how long each has been away and what the note
said. That list is an index from the keyword flag, not a ruling. It started at the end of
the history block, and the first two generated weeks brought nothing on it back —
`lying_triceps_extension` due, and no open issue anywhere near a wrist — so it moved into
the task. The returning exercise's note is one sentence code writes, until agent 2 exists.

**Not yet carried to `SKILL.md`.** Item 12's ruling makes `SKILL.md` authoritative for the
judgment, and it is his to edit; the paste-ready paragraph was handed over on 2026-09-15.
Until he adds it, this entry is the register of the divergence.

**Still open, and his:** which movements an open issue covers is judgment, and the model
judged it badly. Making "leg extension under a knee issue" checkable needs facts about
which joints each movement loads. The glossary already says a Movement knows that, but it
sits close to the 2026-08-06 `kneeSensitive` ruling, so it is not decided here.

*What would change this:* a returning exercise that hurts him on its return week — which
would say the two weeks, or the rung, are the wrong numbers.

## 2026-09-15 — The unit is the pair, a week is repaired from its findings, and "send everything, ask once" is over

**Measured with real calls before it was ruled**, same prompt material, `reasoning_effort:
low` (`runs/20260915-191016-unitprobe-*`):

| unit | requests a week | finished | reasoning | validator errors | tokens a week |
|---|---|---|---|---|---|
| whole week | 1 | **0 of 3** | 1,953-2,109, cut off | no week came back | — |
| pair (push 1+4, pull 2+5, legs 3+6) | 3 | **6 of 6** | 837-1,130 | 2 and 3 | ~16.3k |
| single day | 6 | **6 of 6** | 537-1,023 | 0 | ~29.5k |

**The week cannot be trimmed back into range.** A decided week is ~1,170 tokens, which leaves
~1,300 for reasoning at the old prompt, and five of the seven week calls on record reasoned
past that. What makes a smaller request fit is the **filter**: a push request needs only push
movements, their ladders and their history, which takes 1,300-1,600 tokens off the prompt.
That is why the unit is *sessions of one type* and not *one day* — a pair gets exactly the same
filter as a day, costs half as much (about 12 generated weeks a day against the 200,000 TPD cap
instead of 6), and "day 4 is a variation on day 1" is decided inside one request.

**His rulings: pairs are the unit, and a generated week must reach zero validator errors.**

**Item 16, recorded rather than quietly overtaken:** the 2026-09-02 ruling rested on
one-request arithmetic, and the gate is per request. A week is now three requests. That is
not a decision to add tools.

**How zero errors is reached, measured, and why it is not "the model got it right":** every
error in the first pair-built weeks was one of three kinds. A mechanical field — the implement
of a movement that loads only one way (`seated_leg_curl` "on plate_loaded", four of five) —
which code now fills. A validator bug (a bodyweight lunge's null load), fixed. And real
mistakes — an invented `standing_calf_raise`, an off-ladder overhead press, per-set rep
schemes the app would misread — which go back to the model with the findings, up to two
repairs. `go run ./cmd/generate` on week 7: three weeks at **0 errors and 0 warnings** under the
validator of the time (one after a repair). **Judged again under the rep-shape check that
followed, they carry 10, 13 and 10 errors**, every one a per-set rep scheme — so no whole week
has yet passed the current validator end to end. Under that check a fourth week's push pair
came back with **11 errors and was clean after one repair**, and its pull pair was clean on the
first ask, before the run was stopped for the session. The "one target for every set" sentence
was added after that and has not been run.

**Zero errors is legal, not safe.** Every generated week put work the open knee-and-achilles
issue names as aggravating into leg day, raised pressing inside the week at least once, and
brought nothing on the OUT FOR PAIN list back. None of that is a validator error. The command
prints so when it writes a plan, and no generated week should be trained until the joint-load
question in the return-rule entry is decided.

*What would change this:* a paid tier, which moves the gate; a split with no distinct day
types, which has nothing to filter; or item 17's quality evidence favouring single days.

## 2026-09-15 — The app changes its look first, and the API reaches a phone through the emulator, then EC2

**His ruling on order: the API is made solid first; then the UI design language is planned
and updated before any other app work,** then the two data-loss bugs (`review_doc.md` *Open
2026-09-15* items 1 and 2), then the screens asked for the same day. No document for the update exists yet; the standing brief is
`AGENTS.md`'s — design is not settled, and a session brings opinions rather than asking him to
specify. The proposal gets written down for him to react to before anything is built.

**His ruling on the path to a phone:** run the app on the Android emulator against the local
API; when the app is right, deploy the backend to **AWS EC2**; test the emulator against that
URL; then update the app on the phone. The 2026-09-04 entry kept the host open and leaned
toward managed Postgres beside whatever runs the binary, for the backups of the only copy of
his history. EC2 for the binary is now decided; where the database lives, and how it is backed
up, is decided at deploy time.

The Android SDK is set up; the emulator itself was deleted a few days before this entry and
he will re-add it.

*What would change this:* the emulator hiding something only the phone shows, which would
move a phone check earlier.


## 2026-09-16 — The file is the source of truth until the skill stops reading it, and that has three stages

**The question, asked by him after a session spent contradicting itself:** if the backend
exists, why does the app still bundle a copy of the movement library, and why is a new
fact being written into a JSON file instead of a table?

**It was answered three different ways in one session before it was answered from the
constraints.** The first answer was "the file is canonical, the app needs it offline" —
generic best practice, and it did not survive the observation that his gym profile is
called *Home gym (Bengaluru)*. The second was "the app's copy is fine, the skill's copies
are the duplication" — which has it backwards: the skill's references were the original,
and `sync-skill-data.js` pushes app → skill, an inversion that is exactly why `skill-v2`
once fell a version behind. The third was "the database should be the source of truth",
correct as a target and wrong as an instruction for this week. None of the three was
derived; each was produced under push-back. The entry is written this way on purpose,
because the failure was the method and not any one of the answers.

**Derived properly, it is a one-line question: who can read it.**

| consumer | reads | can it query Postgres? |
|---|---|---|
| the skill | files under `~/.claude/skills/...` | no — and it writes his next few real weeks |
| the app | its own bundle | no — and there is no release this weekend |
| the API generator | Postgres | yes |

A source of truth has to be readable by every consumer, and only a git-tracked file is.
So **the file is the source of truth, and the database and the app bundle are both
generated from it.** One writer, one direction, three outputs — a build, not a
duplication. It flips to the database when the last consumer that cannot query it is
gone, which is the skill retiring, which is the milestone-1 question. **The architecture
question and the milestone question are the same question**, and it resolves in the right
order without anybody forcing it.

**The three stages, each triggered by an event and not a date:**

1. **Now.** File is source of truth; `dbseed` fills Postgres, `sync-skill-data` fills the
   skill. Load-pattern labels go in `movement-library.json`; a hold goes in
   `user-profile.json`.
2. **The API writes a week he actually trains** — it passes the validator *and* the
   joint-load checks *and* he does it. The skill stops being the writer, and `holds`
   becomes a table: until the constraints screen exists he says it out loud either way, and
   it is written through the API instead of by hand into his profile.
3. **The phone can reach the API** (emulator → EC2 → phone, ruled 2026-09-15). Reference
   data flips: the database is authoritative, the app fetches and caches, its bundle
   becomes a generated seed rather than the original. `sync-skill-data.js` is deleted and
   the skill's references go with it.

**Why this is not a trap:** `internal/prompt`, `internal/validate` and `cmd/generate` do
not import `internal/load` and cannot read a JSON file. The API already reads only
Postgres. Flipping the source of truth changes how the database is *filled*, not how
anything *generates*. The expensive half is already done and already pointing at stage 3.

**The cost of staying at stage 1, stated so it is not a surprise:** a rung still cannot be
inserted between two existing ones. `implements` is append-only by trigger with `rungs` as
an array in one row, and *the append-only rule exists because the app bundles a copy* —
the 0001 comment says so in as many words. Remove the copy at stage 3 and the rule's
reason goes with it. Until then a new rung is an edit plus a reseed. That is `review_doc.md`
item 6.

**The rule that came out of it, and the one to apply next time before theorising:** data
goes where it is *written* and where it must be *read*, in that order. Written by a human
and read by the app with no network → a file in the app repo. Written by a human and read
only by the server → wherever the server reads. Written by the system → the database.
Written by the user at runtime → the database. And: do not remove a duplicate that is
buying offline capability; remove duplicates that have no single writer.

*What would change this:* the skill retiring, which starts stage 2 the same day.

## 2026-09-16 — His profile has two copies, no sync and no version control

Found while carrying the hold to the thing that would act on it. `sync-skill-data.js`
syncs `movement-library.json` and `gym-profile.json` to both skill destinations, and those
four were verified in sync. **It does not sync `user-profile.json`, because that file has
no home in the app repo** — the app does not need his profile. So the profile exists twice,
at `skill-v2/references/` and under `~/.claude/skills/`, kept level by hand.

They were identical, which is luck rather than design: the live copy had not been touched
since 2026-08-27 and would have had none of today's additions. A hold written into one of
them is invisible to the skill reading the other, which is the whole point of writing it.

**Neither location is a git repository.** `skill-v2/` is not under version control and
neither is the installed skill. The only copy of his open issues — one of which is a live
medical report — has no history, no backup and no diff. `movements` and `implements` are
protected by an append-only trigger and a hard rule; the file that actually holds his body
is protected by nothing.

Copied v2 → live for now, so the hold reaches the skill. **Where the profile lives
canonically, and whether it goes into a repo, is his: it is his data and it is medical.**
Open in `review_doc.md`.

*What would change this:* nothing about it is settled; it is a defect waiting on a ruling.

## 2026-09-16 — A step is a percentage, not a rung, and an A/B settled it before the rules changed

**His correction, and it inverted a conclusion reached an hour earlier.** Weeks 4 and 5
both raise leg press between day 3 and day 6 — 75→80, 80→85 — and that was read here as
evidence that a mid-week increase is normal practice, with a recommendation to soften the
new check. It is the opposite. He was chasing 1x bodyweight on leg press against a known
1.5-2x benchmark, at 92kg, deliberately and fast, and the knee and achilles are the
result. **The injury's cause was proposed as the calibration baseline.** The check stands;
weeks 4 and 5 failing it is the check working. "Calibrate against weeks 4-6 clean" is
retired with it — the baseline is *weeks he would repeat*, which those are not.

**What the logs say, measured rather than remembered.** Every week-on-week load change in
weeks 1-5, as a percentage of what he was carrying: +67% (straight_arm_pulldown,
triceps_pushdown, lateral_raise), +50% (calf_raise, lat_pulldown, hammer_curl,
cable_crossover, **incline_chest_press — the week his shoulder flared**), +40%
(leg_press), +25% (seated_chest_press, pec_deck_fly, chest_supported_row,
seated_cable_row, **seated_calf_raise, whose reps then fell 15/12/15 → 10/10/10 at
`hard`**). Leg press is the closest thing to guideline-shaped in the whole history — 80→85
is 6.3% — **and it is the one movement he says he can still do at 80.**

One apparent outlier in that list was a recording artefact rather than a jump, and the
log's own note explains it. **Settled, and not to be reopened: the logs are the record of
what happened and are not edited to make an analysis tidier.** Where a number needs
context, the note beside it already carries it. The real defect it points at is the app's
— nothing captures which implement a number was measured on, which is why the ambiguity
existed at all, and that is tracked as the implement gap rather than as a log to correct.

**The mechanism, and the rule that was missing.** A rung is an *absolute* step — 5kg on
the pin stacks, 2.5kg on the dumbbells — so its real size depends entirely on what it is
added to. 5kg is 6% on an 80kg leg press and 25% on a 20kg calf raise; 2.5kg is 50% on a
5kg dumbbell press. Rule 1 said "advance the load one rung" and had no notion of
percentage at all, so it was roughly right on his heavy compounds and wildly aggressive on
everything light — which is precisely the set of movements that have hurt him. The [ACSM
position stand on progression models](https://pubmed.ncbi.nlm.nih.gov/19204579/) puts the
step at **2-10%, low end for small-muscle exercises**, applied when the lifter beats the
rep target by 1-2 on two consecutive sessions.

**His model of the system, which the rules did not carry.** Workouts go up by default —
rule 1 is correct and an earlier proposal here to invert it to "default is hold" was
wrong. A load comes down for exactly three reasons: it went up too fast, pain, or a real
injury treated with surgery or medication. **Each is a stop, not a slope.** From a floor
the only directions are up or static. That is the guarantee rule 1 was reaching for, and
stating it as a floor is what lets the cap exist without opening a path downward.

**Measured before it was written.** Two isolated readers generated week 7 from identical
data — same library, same gym, same profile including the new holds and joint labels —
differing only in the Progression section:

| | loads over the cap | validator errors | held | progressed by reps |
|---|---|---|---|---|
| his week 6 | 13 / 33 | — | 12 | 3 |
| week 7, the API, same morning | 21 / 33 | 28 | — | — |
| **A, unchanged rules** | 11 / 33 | 13 | 11 | 3 |
| **B, revised rules** | **1 / 33** | **3** | **21** | **12** |

The clearest single slot is `hip_abduction`: A raised it 40 → 45, a third straight week of
+12.5% on reps that never moved; B held 40 and moved the target 15 → 15-18. B's three
remaining errors are one genuine miss (`face_pull` +33%, where it carried week 6's
prescription forward against its own anchor), one artefact (`overhead_triceps_extension`
7.5 on a dumbbell against 20 on a pin stack — not an increase, and the validator cannot
see it because `LastCarried` is not implement-aware), and one fair call.

**A/B also found two rules written the same day fighting over one slot.** `heldNotDropped`
demands a held pattern stays in the week; the no-history refusal made that unsatisfiable,
because every way of keeping it is either an increase or a movement with no history. Arm A
brought an overhead press back at 15kg — exactly what he asked for after *"I did shoulder
press once and then never again"* — and the check refused it. Only `light` and `block`
refuse an unknown movement now. **Neither reading found this; running it did.**

**Carried:** five rules into `RULES_OF_CREATION.md`, and the `## Loads` paragraph that
carried a weaker version of the same rule at a quarter of the load was deleted rather than
left to contradict the caps — it is worth noting that a 25% threshold already existed and
still permitted 50% jumps. The rules ceiling goes 1,400 → 1,600, funded from 856 tokens of
slack under the TOTAL, with the measurement in the comment rather than in a commit message.

**He lifted the standing rule against editing `skill-v2/SKILL.md`** — *"if the skill
response was correct and up to par, then you can update the main itself"* — and the
revised Progression section is now in `skill-v2/SKILL.md` and in the installed skill.
Three stale rule cross-references introduced by the renumbering were found and fixed
first. The pre-change copy exists on Claude.ai; neither the skill nor the profile is under
version control.

*What would change this:* a week under these rules that stalls him — loads that never move
because the rep trigger is never met — which would say the trigger, not the cap, is wrong.

## 2026-09-16 — Smith squats and calf raises stay `light`, and the profile moves into the database

**Two rulings from him, answering `STATE.md`'s two owed decisions.**

1. **`light` is fine for now** for Smith squats and loaded calf raises. The latest generated
   week puts a Smith squat and two calf raises in day 6 under the load he last carried, and
   that stands. Revisit if either brings the knee or the achilles back.
2. **The profile lives in the database, and the finished product has no
   `user-profile.json`.** His reason is the product, not the backup: *if this app is to be
   usable by someone else, plan generation has to be decoupled from him, and the end user
   has to be told what they are expected to provide.* The profile becomes something a user
   enters and edits in the app (the profile page on his FE list), not a file somebody
   hand-writes.

**How this fits the three stages ruled earlier today.** It does not undo them. The skill
still reads the file and still writes his real weeks, so the file stays the writer until
stage 2. What changes is the destination: at stage 2 the whole profile, not only `holds`,
moves to the database and is written through the API.

**What it exposes, found while checking what "in the database" would take.** The store is
one person wide. `weeks` is keyed `(week, kind)` and `week_digests` `(week, movement_id)`,
with no person column. `implements` is one home gym, shared by everyone. Every command
hard-codes `personID = "default"`. `person.profile` is kept as unshredded JSON *because
its shape was still moving*, and `prompt.Person` rejects any key not on a list written
for his file. `RULES_OF_CREATION.md` addresses "he" throughout, which is harmless, since
the reader is only ever one person, but it is written from his history. None of this is
wrong for milestone 1. All of it has to change before a second person can exist, and a
person-keyed migration costs least while there is exactly one person's data to move.

**The profile gets a schema, which reverses the 0001 reasoning on purpose.** "Do not
extract a column until it will not change" was right for a file he edited by hand. A
profile a stranger fills in through a form is a contract, and the contract is the list of
expectations he asked for: what the user must state, what is optional, and what the
system derives on its own.

*What would change this:* nothing about the destination. The order is open: see
`workouter-api/STATE.md`.

## 2026-09-16 — A load climbs one step on its own ladder, not a percentage

**His ruling:** replace the percentage cap with a step count, two steps as the hard limit
*"or if you want take just one step."* **One step was taken.** Two would allow 5 → 10kg on
a dumbbell (+100%), and the shoulder flare followed a single +50% step.

**Why the percentage failed, which he found:** the smallest step on a light load is always
a large percentage. Pin stacks move only in 5kg (25 → 30 is +20%), dumbbells in 2.5
(5 → 7.5 is +50%). `validate.stepSizes` refused anything over 10% with no exception, so
every pin-stack and plate load under 50kg and every dumbbell weight was frozen for good.
The rules' own escape, *add reps, then take the rung*, was invisible to the check. The
5% isolation tier was that session's reading of the ACSM range, never his, and it is gone.
A session also answered his question by assuming a 2.5kg step on a pin stack without
reading `gym-profile.json`. The ladders are in the data, and that is where to read them.

**Built:** `Facts.MaxSteps` (1) replaces `StepCapPct`. `stepsBetween` counts rungs on the
implement's ladder, including `beyondStep` past the top and the odd 3kg dumbbell pair
(so 2.5 → 5 is two steps), and counts down on the assist stack, which needs no bodyweight.
Rules 1 and 2 were rewritten in `RULES_OF_CREATION.md` (rules block 1,519 / 1,600, budget
exits 0) and in `skill-v2/SKILL.md`. Whether a step is *earned* (reps beaten) stays with the
model; the check only counts.

**Calibration, weeks 4-6:** step-size findings 34 → 4. Three are the false alarms in
`TRACKER.md` (lat pulldown against the light day twice, Smith squat across two machines);
one is real: leg press 70 → 80, two plate steps, in week 4.

*What would change this:* a week where one step at a time stalls a heavy lift that could
safely take two, which would argue for a larger limit on heavy loads only.

## 2026-09-16 — Calibration pins its expected errors instead of demanding none

`validate -all` demanded zero errors from six weeks he has ruled partly wrong, so it failed
every run and caught nothing. It now compares against `cmd/validate/calibration.txt`: 31
errors, each pinned with a reason. A NEW error (a check got stricter or broke) or a GONE
one (a check got looser) fails, and the fix is to read it, then fix the check or rule on
the week, then `-all -pin`. Verified by deleting one pin and watching it fail.

**Three false alarms were fixed before pinning, so none got pinned as truth:**
- a history row describes the week's *last* session, so week 3's light lat-pulldown day
  (20) hid the heavy one (30). Rows now keep `top_load_kg`, and a step counts from it;
- week 3's Smith squat was logged as "barbell", an implement the library has since taken
  away from it, and its 5kg was plates only where week 4's 25 counted the bar.
  `implement_outgrown` marks such a row, and no load is compared to it;
- a lighter second slot of a movement is not a reduction when another slot that week
  still carries the load (week 5 triceps pushdown, day 1 at 30, day 4 at 25).

Migration 0007 is additive; the history rows were rebuilt by `dbingest`. Weeks 4-6 went
from 41 errors to 7, all real and all already ruled his mistakes. One pin names a data gap
rather than a mistake: week 1's "couldn't complete" is stored as no difficulty, so week 2's
seated-row reduction looks unexplained. The app owes an outcome field.

## 2026-09-16 — A repair message names the number that passes, and a week is budgeted at its worst case

Two week-7 runs failed the same afternoon, ~42k tokens, no week.

**Run 1** was refused on its last pair after two pairs were paid for. `budget` measured each
pair with no other day decided, and a real week's later pairs also list what the decided
days use: 425 predicted, 504 real, ceiling 500. `budget` now measures each pair with the
latest stored week standing in for the other days, `generate` preflights every pair that
way before its first call, and the task ceiling is 650 (worst case 556; TOTAL at most
4,811 of 5,500).

**Run 2** spent both repairs on one slot: an assisted pull-up, never logged, at 5kg of
assist. The `first-load` error said the number was wrong and that bigger is easier, and
the model answered 10, then 5. The error now names the smallest rung that passes ("Set
targetWeightKg to 50kg or more"). **The general rule: a finding the repair loop acts on
says what would pass, not only what failed.**

Across both runs the one-step rule raised no error.

---

## 2026-09-28 — The planner is an agent with tools. The 2026-09-02 no-tools ruling is reversed

**His ruling, in his words:** *"My whole goal all this time was to create a proper agent. I
was asking for tool use. We set the DB up so that it could work like a RAG and we could use
tools to fetch required data from there ... The agent would plan the stuff, not the code."*
The use case: request next week's plan, leave for the gym, find it ready on arrival, without
the JSON round trip through Claude.

**What the record shows went wrong.** The goal was never recorded as the goal. On 09-02
`generation-design.md` §10 ruled "no model-facing tools in milestone 1": a tool round trip
pays a second full admission, and nothing is large enough to be worth retrieving. The token
half had already been refuted on 08-31 (`context-management.md` §2: cached prefixes don't
count toward rate limits), and was refuted again on 09-07 (`review_doc.md` item 16: the gate
is per request, so each round trip is legal on its own). Both times the record wrote "not a
decision to add tools" and went on optimising a one-shot stuffed prompt: pairs, then a
repair loop, which is a multi-turn conversation with the tools left out. On 09-28 a session
went further and proposed replacing the model with a rules engine. **He called it a con of
agentic coding: a confident early ruling gets re-read as settled truth by every session
after it.**

**The strong version of the objection, and why it does not decide this.** A multi-turn loop
re-sends a growing conversation, every request must still fit 8,000 TPM (prompt plus
reserved output, checked before the model runs), and a rule the model forgets to fetch
fails silently. All true. The answers: rules are never fetched (sent whole in the system
prompt; AGENTS.md "tools for data, not rules"); each request is sized and asserted like any
other; and an async request tolerates a loop that paces one turn a minute. **Measured the
same day on his free key:** a tool call and its follow-up worked (586 tokens). Groq's docs
say cached tokens do not count toward rate limits, **but on the free tier they do**: the same
4.8k prompt sent 2s later was refused ("Used 4468, Requested 4839"), and a warm repeat a
minute later reported no cached tokens and cost the full 4.8k. So every token re-sent in a
loop is paid for, and the agent is designed for few turns and small tool results. He ruled
the same day: slow is fine, wasted tokens are not. Cost on the paid tier is $0.15/M input, $0.075/M cached, $0.60/M
output (Groq's model page), cents per week.

**What carries over:** the store and digests become what the tools serve; `internal/validate`
becomes a check tool and the guard on submit; `internal/tokens` and the ledger become
context management for the loop; `cmd/eval` measures the agent against his weeks and the
repeat-last-week baseline; `RULES_OF_CREATION.md` becomes the system prompt.

*What would change this:* nothing about the goal. The architecture of the loop (turn caps,
how tool results are compacted, free vs paid tier) is owed and is his to confirm.

---

## 2026-09-28 — Users and a versioned profile; the order of work to the end

**Users, his rulings.** `personID = "default"` gives way to a **`users` table**, and its id
goes on `weeks` and `week_digests`. The profile lives **in columns on `users`**, not in
`user-profile.json`, and **the app has a screen that reads and writes it**. It is **versioned**,
because bodyweight and issues change. Proposed, not yet his call: stable fields as columns;
bodyweight, issues, holds and exclusions as dated rows, so "what was true in week 5" is a
query (which also stops a backtest from seeing issues reported after the week it plans).
The gym stays one shared standard: weight increments are the same in every gym, and a gym
with more machines only adds rows. Migrating `user-profile.json` needs his yes first: one
entry in it is a live medical report.

**The order, his ruling.** Backend first: the agent, then the users and profile, then a
generate endpoint run and tested locally. Then EC2 with logging and backups. Then the app,
where a design update is done together with the data-loss bugs (the note lost when the
phone locks is the one that can bite while he trains).

*What would change this:* the users design once it is built; the order only by his word.

---

## 2026-09-29 — The agent runs: facts pre-loaded, one day per conversation, library grows by new IDs

**The agent exists** (`workouter-api/internal/agent`, `cmd/agent`). One conversation per day;
the rules are the system prompt; tools are `get_history` and `submit_day`, whose enums are the
day's candidates read from the DB every run. Measured on week 5 Push: a clean day is one turn,
~5.4k tokens. `STATE.md` has the numbers.

**His rulings today:**
- **Pre-load the day's facts** instead of a `get_day_context` fetch turn. Every day needs all
  of them; the fetch turn cost ~2.3k a day for nothing. The model keeps tools for what a day
  may or may not need (`get_history`, which it used unprompted on the first run) and the gate.
- **Day-by-day generation is fine**, as long as the tools carry progressive overload with care.
- **The library grows by new IDs where a load is not comparable.** `single_leg_extension`,
  `single_leg_curl` (a per-leg load is its own scale: the bilateral deficit), and
  `hip_thrust_machine` (plate-loaded; `hip_thrust` was never logged, so no history split).
  "Better safe than the agent hallucinating." Barbell curls stay `bicep_curl` on a barbell;
  the name does not change. Pulldown attachments become IDs once he says which his gym has.
- **New movements are welcome and start light; injury-parked ones come back.** Balance across
  the body matters. The tools state facts (never trained, sets per muscle, what opened the
  day); the rules decide.
- **Agent 2 is retired once the tools work**, and the cleanup pass (removing agent 1, agent 2
  and anything unused) comes **after** the tool work is complete, not before.

**Learned, not ruled:** a tool result that editorialises steers the model. "Never trained
(welcome for variety)" produced a day of five new movements and dropped every progressing
lift; facts only fixed it. And a warning that ends a conversation never reaches the model, so
warnings now go back once before a day is stored.

*What would change this:* a whole-week eval that shows per-day conversations lose too much
(the anchor is already being dropped), or tokens per clean week well above the one-shot's.

---

## 2026-09-29 (later) — The backend is closed up to EC2: an API the app plugs into, per-day

**His direction:** close the backend up to EC2 today, solid enough to plug into the app; the
app will move to per-day generation with the design update.

**Settled by doing (one line each, per "decide, do, note it"):**
- **The API** (`workouter-api/docs/api.md`): library, weeks, plan and log get, log `PUT` (the
  app's whole-week export; the one it replaces is kept), profile get and `PUT`, and
  **asynchronous per-day generation** (`POST .../generate {"days":[n]}` → a job; each accepted
  day is in the plan the moment it is accepted). One worker, because the free tier is one
  conversation at a time. Jobs survive a restart.
- **His real weeks are never overwritten.** Generating over a week he trained is a backtest,
  which records its days (`generated_days`) and writes nothing to `weeks`.
- **The person comes from the token, not the URL.** Multi-user (B6) becomes a token-to-user
  mapping and a `user_id` column, with no change to the app's routes; it waits for a second user.
- **The profile is a versioned document**, not columns (B7): `PUT` must read the way the agent
  reads it, every replaced version is kept, and a re-seed no longer overwrites an app edit.
- **Warnings the agent hears once:** the anchor holds under three weeks; a copied day; a fourth
  never-done movement in a week. Refusals name the value that passes (reduction included).
- **Cleanup:** the one-shot planner and the notes agent are gone (git keeps them). Whether a
  submitted day carries a short coaching note is open, and not needed to plug in the app.
- **Deploy shape:** one 51 MB Docker image with the server and `dbmigrate`; without a token it
  will not listen beyond loopback. The deployed database is restored from the local one.
- **Library:** `close_grip_pulldown` (V-handle) and `neutral_grip_pulldown` (multi-grip bar), the
  attachments his gym has; the 48" lat bar is `lat_pulldown`. Every new ID has an app diagram:
  CI failed on the first three for lack of one.

*What would change this:* a second user (B6 becomes real work), or the app needing a route the
contract lacks.

## 2026-09-30 — Rule 3: a load steps up at the top of the rep range, not past it

**His ruling**, on the evidence below: take the step when every set reached the top of the rep
range (a single number is its own top), or when some did and every set did the week before.
Below that, hold and work the reps. Replaces "advance when they do 1-2 reps over target,
preferably twice running; hitting it exactly means the load is right, so repeat it" (09-16).

**Why:** in every week 5 backtest the agent held where he went up (chest press, cable row, leg
curl, both abductors, leg press). His weeks 1-6, the load the week after, by how the reps sat
against the target:

| reps against the target | up | hold | down |
|---|---|---|---|
| every set over the top | 1 | 0 | 0 |
| every set at the top | 17 | 9 | 1 |
| some sets at or over the top | 8 | 10 | 2 |
| inside the range | 3 | 5 | 0 |
| below the range | 0 | 6 | 2 |

"Over the top" happened once in six weeks, so the old trigger almost never fired, and "hitting
it exactly, repeat it" told the agent to hold exactly where he steps. The target was also
missing from the history lines, so the agent could not see the top at all; it is now shown on
each movement's latest exposure (API `777aae5`).

**Where it lives:** `workouter-api/RULES_OF_CREATION.md` now. `skill-v2/SKILL.md` gets the same
change once a week 5 eval confirms it (the edit rule for the skill: verified changes only).

*What would change this:* an eval where loads move his way no better than repeating last week
(34%), or a step taken on the second clause that he has to walk back.

## 2026-09-30 (later) — Rep ranges follow the movement's role, capped at 15

**His ruling.** Main compound lifts (presses, rows, pulldowns, leg press, squats): 8-10 or 8-12,
heavier, for strength. Accessories and isolation: 10-12 or 12-15. Never above 15, unless an open
issue calls for light and high, and the note says why. Nothing said this before, and his seven
plans had 12-15 on 105 slots, 10-12 on 64, 8-10 on 9; the only targets above 15 were week 7's
hip abduction and adduction (15-20).

**Reps past the top** (prescribed 15, did 20): the load is light, not a new target. One step
(the one-rung cap still holds), the range stays; if they overshoot again at the new load, another
step next week. The app may let someone log more reps than asked; if they keep overshooting after
the load has risen, that is a preference, and the place to raise it is the talk before planning
(B25), not a silently widened range. **Unless the note says so** (his ask, same day): a note on
the exercise saying the extra reps were wanted is the intent; the agent holds the load and uses
their range. Notes already reach the agent on every history line, so nothing new is needed in the
app; a one-tap "more reps on purpose" tag would make it cheaper to say (app, later).

Evidence: hypertrophy is similar across roughly 6-30+ reps taken near failure (Schoenfeld et
al., 2017, J Strength Cond Res, meta-analysis); strength favours heavier loads; the ACSM 2009
position stand gives novices 8-12. High reps are not harmful, they buy little strength per set.

*What would change this:* a joint issue that needs light-and-high work on more than the odd slot.
