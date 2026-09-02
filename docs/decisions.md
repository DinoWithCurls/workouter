# Decisions

Choices that were argued once and shouldn't be re-argued from scratch. Each entry
says what was decided, why, and — where it matters — what would change the answer.

**This file is not a planning doc.** The convention elsewhere is implement → one
line in `RELEASES.md` → delete the doc. This one persists: a plan describes work
that stops existing once it's done, a decision keeps applying afterwards.

**Oldest first** — entries are appended, so the newest is at the bottom.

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
