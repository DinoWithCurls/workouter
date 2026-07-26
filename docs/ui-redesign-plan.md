# UI Redesign Plan — "Tide"

> ⚠ **2026-07-26: the language is no longer settled.** Tide was authored entirely
> in light and the app already ships dark mode — see **§2.1**. Resolve that before
> building anything; it may mean replacing Tide, not patching it.

> Status: **direction agreed, build DEFERRED.** Nothing in `src/` changes until the
> planned library work (42→72 movement expansion on `feat/library-expansion` + its
> SKILL.md text) has shipped. This doc captures the decisions so the build is a
> straight execution when we unpark it.

## 1. Goal

Move the app off its current hand-rolled Material 3 skin (`src/theme/md3.ts`),
which reads as "basic," and onto an **authored design language of our own** —
distinctive, not adopted from any component kit. The language is called **Tide**.

Guiding constraints (unchanged from how the app already thinks):
- Visible progress is the only fuel — every screen should surface it.
- Lazy-user law: harvest data already flowing, never add a field.
- One-hand, at-the-rack, mid-workout is the real usage context.

## 2. The design language: Tide

Cool, flowing, frosted. The opposite of flat tonal Material. Escapes "basic" by
using **depth (blur + soft shadow) instead of borders and grey boxes**, and a
single accent rationed to one meaning.

Tide is defined as **tokens** (see §7 — this is deliberately engine-independent):

- **Color** — aqua/mint radial-gradient grounds; frosted-white translucent
  surfaces; one teal accent `#12b3a6` (→ gradient `#16c2b2`→`#0e9bb0`) that means
  *"you"*: the working weight, the log action, a done pip. Warm `#a98a7e` reserved
  for the quiet destructive action (remove set) so it never competes with teal.
- **Shape** — continuous large radii (cards 24–30, sheet 30/42). No hard edges.
- **Type** — rounded system stack (`SF Pro Rounded` / system-ui rounded); heavy
  weights on numerals, wide-tracked uppercase micro-labels. One display face may be
  added later via `expo-font`.
- **Elevation** — never a border; frost + soft teal-tinted shadow.
- **Motion** — see §5.

### 2.1 ⚠ BLOCKER — Tide has no dark mode, and the app already has one

Found 2026-07-26. This doc did not mention dark mode anywhere; the design was
authored, mocked and agreed entirely in light.

**The app supports dark today** and has since before this plan: `app.json` sets
`userInterfaceStyle: "automatic"`, `md3.ts` carries a full `darkScheme` beside
`lightScheme`, `useTheme()` follows the system preference, and the status bar
flips with it. **So building Tide as written is a regression, not a gap** — it
removes something that works.

It is not a palette swap. Tide's two load-bearing ideas are both light-native:

- **"Frosted-white translucent surfaces"** over **"aqua/mint radial-gradient
  grounds."** Frosted *white* over a dark ground is fog, not frost. Dark needs an
  inverted frost (dark translucent, light hairline) over a deep teal-black ground.
- **Depth instead of borders.** Soft shadow is how Tide separates surfaces, and
  shadow barely reads on dark — dark UIs conventionally separate by *lightening*
  the surface, which fights "never a border" and the translucency at once. The
  "two frosted layers = mud" problem §4 solves with Hero gets worse, not better.

**Decide the language against dark before building any of it — Tide is not
locked.** If frosted translucency can't be made to work twice, the honest move is
to pick a language that survives both schemes rather than to bolt a dark palette
onto one that doesn't. Steel / Scoreboard / Editorial (§Prototypes) were judged in
light only and deserve a second look under this constraint. Re-render the mocks in
both schemes before choosing — the decision is visual and prose won't settle it.

Mechanism is free either way: NativeWind gives `dark:` variants off `colorScheme`,
and re-tokened `makeStyles` already switches on `useTheme().dark`. **The missing
work is the second set of values and the judgement of what frosted-dark looks
like** — token-layer work, not a polish pass. It lands with §9 step 2 or not at all.

## 3. Structure

**Kill the accordion.** Replace the scrolling list of expand/collapse cards with
**one exercise at a time inside a partial-height bottom sheet.**

Two independent decisions (they got conflated once — noting it so we don't again):
- **Container = partial-height bottom sheet.** Smaller than screen, leaves a peek of
  the base at top, has a grabber. NOT a pushed navigation route (per-exercise
  push/pop = friction, rejected). NOT full-screen.
- **Movement = one-at-a-time, horizontal swipe** between exercises. ~0 navigation
  taps per session vs ~6–12 for the accordion.

**Gesture arbitration** (three gestures, cleanly separated):
- Swipe sideways → previous / next exercise.
- Scroll up/down → card content taller than the sheet.
- Drag down **from the top / grabber** → dismiss the sheet. Dismiss only fires when
  the inner scroll is already at the top; otherwise a downward drag scrolls content.
  User is on gesture nav (no nav bar), so nothing competes with the down-swipe.

The **day** shrinks from a list to a slim segmented progress bar (e.g. `3/6`).
Order stays reorderable (swipe freely / tap the bar to jump) — matters because he
reorders under time pressure.

**Show the exercise figure by default.** Today it's hidden behind a "+ How to do it"
toggle. In the roomier one-at-a-time view the diagram is shown by default as
*recognition* (am I on the right movement / set up right?), while the written cues +
YouTube stay one tap away behind "＋ cues".

## 4. The card: "Hero" active-set

Within an exercise, only the **active set** is expanded; done sets collapse to
receipts, upcoming sets are dimmed.

- Header: name · muscle · target weight, with the **▲ vs last week** delta right
  under the title (progress in view at the decision moment).
- Done sets → compact receipt chips (each carries a small ✕ to remove → `removeSet`).
- **Active set = Hero**: big centred weight, reps, and the log action. This is the
  set you're editing.
- `+ Add set` (`setExtraRows`) and a quiet `✕ Remove set` (`removeRow`) under the log.
- Difficulty chips (`draft.difficulty`) and implement picker (`draft.implement`,
  only when >1 implement) — soft pills.
- **Completed** (`draft.completed`) — promoted from a small switch to a full-width
  teal bar. *(Open question — see §8.)*
- Notes (`draft.notes`) — free text in a soft field.

Rejected earlier: the first "active set expands" drawing nested a translucent panel
inside the translucent card (two frosted layers = mud). Hero fixes it by putting the
active set in open space, not a sub-box.

## 5. Motion system

Four springs, each with one job. In-app these are **Reanimated** worklets (already
installed, v4.5) on the native thread — and they finally give the currently-dead
`motion.*` tokens in `md3.ts` a consumer. All non-essential motion respects
`prefers-reduced-motion` / `AccessibilityInfo.isReduceMotionEnabled`.

1. **Log-set pop** — the fuel made kinetic: weight number pops (scale ~1.16, ~320ms),
   the receipt slides up into place, a set dot fills, one haptic tap.
2. **Weight slider snap** — thumb settles onto the nearest real rung (~180ms spring).
3. **Sheet give** — grabber drag follows the finger 1:1; springs back under a
   threshold, dismisses past it.
4. **Set promotion** — layout spring: on log, the next set rises into the Hero slot
   while the done set shrinks to its receipt. Hero *requires* this or it visibly jumps.
5. **Ambient drift** (optional) — Tide gradient breathes slowly (~18s); off under
   reduced-motion.

## 6. The weight slider

The one place a slider earns its keep. Weight → a horizontal slider that **snaps to
the gym's real load ladder**, reusing the existing `nextRung` / `prevRung` /
`snapToRung` in `src/data/gym-profile.ts` (dumbbells 2.5kg, pulleys 5kg, plate-loaded
per implement). **Last week's load is a fixed mark on the track** — you slide past it,
so progress is spatial. Keep `±` buttons at the ends for single-rung nudges.

Reps stay a `±` stepper (too few values to drag). A *free* slider is explicitly
rejected — it would fight the discrete plate ladder; this slider *is* the ladder.

## 7. OPEN DECISION — the styling engine

**Not decided.** Tide is authored as tokens, so the engine is a swappable
implementation detail — the language looks identical regardless. Do not assume
NativeWind (that was an early over-commitment on my part). Candidates:

| Option | Nature | For | Against |
|---|---|---|---|
| **Custom `makeStyles` (current)** | Already in repo, StyleSheet + token context | Zero new deps; already themed; lowest risk on bleeding-edge RN 0.86 / React 19 | We maintain the plumbing ourselves |
| **react-native-unistyles v3** | Token/theme styling lib, C++ core, New-Arch native | Built for exactly this (authored themes), fast, StyleSheet-like API | New dep; verify Expo 57 / RN 0.86 support |
| **NativeWind** | Tailwind utilities for RN | Familiar idiom, recognizable | Build-time config; compat risk on latest RN/React |
| **Tamagui** | Design-system + compiler | Tokens/themes first-class, powerful | Heavy, learning curve, compat concerns |

Decision criterion: pick the one that renders the Tide token set with the least
risk on our RN/Expo versions and the least new surface area — quite possibly just
**re-tokening the existing `makeStyles`** and adding no dependency at all. Settle
this at the start of the build, not now.

## 8. Other open questions

- **Completed** as a full-width teal bar vs staying a quiet switch.
- **Figure size** in the default view (current mock is modest ~116px tall).
- **Ambient drift** amount, or drop it entirely.
- Where the **difficulty** rating surfaces — always visible vs after the last set.

## 9. Build order (when unparked)

Small, verifiable steps, phone-testable early:
1. Settle the engine (§7).
2. **Tide token file** replacing `md3.ts` values (color, shape, type, motion, blur)
   — **in both schemes, or the language changes (§2.1).** `md3.ts` carries a
   `darkScheme` today; a token file with one scheme is a regression.
3. **Sheet + one-at-a-time shell** in `src/app/index.tsx` (replaces the accordion
   list); wire the swipe pager + drag-to-dismiss + progress bar.
4. **Hero exercise card** rebuilt against Tide tokens — start here on-device so the
   feel is validated before the rest.
5. **Weight slider** over the gym-rung ladder; figure-by-default.
6. **Reanimated motion** (§5); reduced-motion guards.
7. Apply Tide to **history** and remaining screens.

## 10. Design debt to clear along the way

- `motion.*` tokens in `md3.ts` are dead (expansion uses `LayoutAnimation`) — the
  motion system gives them a real consumer.
- Top of the type scale (`display*`, `titleLarge`, `bodyLarge`) is unused — Hero's
  big numerals are where it finally gets used, curing the "nothing is ever big"
  flatness.

## Prototypes (rendered, for reference)

- Design languages (Steel / Scoreboard / Editorial / **Tide**): flow & skin studies
- Tide full screen, complete card, one-at-a-time pager
- **Interactive motion + weight slider** prototype

(Artifact URLs live in the chat that produced them; re-publish to refresh.)
