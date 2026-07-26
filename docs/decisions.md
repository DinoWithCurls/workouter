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
