# Decisions

Choices that were argued once and shouldn't be re-argued from scratch. Each entry
says what was decided, why, and — where it matters — what would change the answer.

**This file is not a planning doc.** The convention elsewhere is implement → one
line in `RELEASES.md` → delete the doc. This one persists: a plan describes work
that stops existing once it's done, a decision keeps applying afterwards.

Newest first.

---

## 2026-07-25 — Stay on Expo; don't move to React Navigation or hand-roll

**Decided:** keep `expo-router`, `expo-haptics`, `expo-sharing`, `expo-clipboard`.

Prompted by "could these not be done via React Navigation or in-housing?"

- **`expo-router` → React Navigation** is the only swap with a real argument: its
  dep tree is fat and web-flavoured for a 3-tab Android app (`@radix-ui/react-tabs`,
  `vaul`, `@testing-library/jest-dom`, `server-only`). But in SDK 57 expo-router
  no longer sits on React Navigation — it ships its own `standard-navigation`, and
  `@react-navigation/*` isn't installed at all. So this is adopting a different
  stack, not unwrapping a layer: it means adding 2+ deps, rewriting `src/app/`,
  and losing `typedRoutes` and `NativeTabs` (a real native tab bar) for a JS-drawn
  one. Net dependency count likely rises. It is a spine replacement, not cleanup.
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

## 2026-07-25 — `expo-system-ui` kept, pending a device check

**Decided:** keep it for now, despite zero imports.

Unlike the others it is a direct dep only — nothing else pulls it, so removing it
genuinely removes the native module. It backs `"userInterfaceStyle": "automatic"`,
so the risk is a white flash or wrong root background in dark mode. That is
device-visible, so it needs the second device rather than a desk decision.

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

Detailed in `docs/ui-redesign-plan.md` §3. Short version: the scroll-position-aware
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
