# Code Structure

Sized by line count and grouped by role. Written for debugging `fix/exercise-sheet-gestures`.

```
src/
├── app/                          # expo-router screens
│   ├── _layout.tsx      (85)
│   ├── index.tsx        (240)
│   ├── history.tsx      (171)
│   └── import.tsx       (361)
│
├── components/
│   ├── exercise-sheet.tsx (450)  ⚠ MODIFIED
│   ├── hero-card.tsx      (548)
│   ├── day-selector.tsx   (64)
│   ├── error-boundary.tsx (70)
│   ├── diagrams/index.tsx
│   └── ui/
│       ├── dialog.tsx        (123)
│       ├── rung-ladder.tsx   (128)
│       ├── rack.tsx          (50)
│       └── colourway-toggle.tsx (40)
│
├── store/
│   ├── log.ts          (254)
│   ├── set-editing.ts  (91)
│   ├── days.ts         (15)
│   └── store.tsx
│
├── schema/
│   └── index.ts         (228)
│
├── theme/
│   ├── colourway.tsx    (92)
│   └── palettes.ts      (142)
│
├── lib/
│   └── export.ts        (46)
│
└── data/
    ├── gym-profile.ts/.json
    └── movement-library.ts/.json
```

## What each file does

### `app/` — screens (expo-router)

- **`_layout.tsx`** — root layout. Sets up the navigation stack and wraps every screen in the app's providers (store, theme, error boundary).
- **`index.tsx`** — the main/home screen. Renders the day strip (`day-selector`) and the exercise cards (`hero-card`) for the selected day; this is where `exercise-sheet` gets opened when the user taps into a set.
- **`history.tsx`** — read-only view of previously logged weeks, sourced from `store/log.ts`.
- **`import.tsx`** — screen for pasting/importing a plan JSON (the output of the workout-plan-generator skill), validated against `schema/index.ts`.

### `components/` — screen-level UI

- **`exercise-sheet.tsx`** (450 lines, currently modified) — the bottom sheet used to log a set: weight, reps, difficulty. This is the file at the center of the current branch's bugs (sizing, exit animations, pager start page, keyboard dismissal). Reads/writes `store/set-editing.ts`.
- **`hero-card.tsx`** (548 lines, largest component) — the per-exercise card on the home screen: name, diagram, target sets/reps, and the entry point that opens `exercise-sheet` for a given set.
- **`day-selector.tsx`** (64 lines) — the horizontal day strip (Push/Pull/Legs/Rest). Recently had a cross-axis clipping fix on short screens (commit `4cd1602`).
- **`error-boundary.tsx`** — catches render errors so one broken screen doesn't crash the whole app.
- **`diagrams/index.tsx`** — one hand-drawn SVG line-art diagram per movement pattern, on a shared 120×120 grid (body in `stroke` color, equipment/direction in `accent` color). Bundled locally, never fetched — purely presentational, used by `hero-card`.

#### `components/ui/` — shared design-system primitives

- **`dialog.tsx`** (123 lines) — generic modal/sheet primitive. `exercise-sheet` is very likely built on top of this, so gesture/sizing bugs may originate here rather than in the sheet itself.
- **`rung-ladder.tsx`** (128 lines) — the "rung" visual from the Rack × Rung design language; likely renders the discrete load steps (the "ladder") for an implement.
- **`rack.tsx`** (50 lines) — the "rack" visual counterpart to rung-ladder.
- **`colourway-toggle.tsx`** (40 lines) — UI control for switching the app's colourway/theme.

### `store/` — app state

- **`log.ts`** (254 lines) — the workout log: draft state for the current week's sets, plus helpers for building/keying exercise drafts (`emptyExerciseDraft`, `exerciseKey`, `WeekDraft`).
- **`set-editing.ts`** (91 lines) — state for whatever set is currently being edited in the sheet. Directly relevant to sheet bugs since it likely drives what the sheet renders/how it opens and closes.
- **`days.ts`** (15 lines) — tiny helper/constants for day-of-week logic (Push/Pull/Legs/Rest sequencing).
- **`store.tsx`** — the store provider. Wires `AsyncStorage`-backed persistence for `plan`, `draft`, and `weeks`/`currentWeek`, and exposes `StoreState` (whether the store is `ready`, the current `plan`, `draft`, and list of `weeks`) via React context.

### `schema/`

- **`index.ts`** (228 lines) — the Zod (or similar) schema for `Plan` and `LoggedSet`/log data. This is the contract between the app and the Claude workout-plan-generator skill — both sides must agree on this shape.

### `theme/`

- **`colourway.tsx`** (92 lines) — colourway context/provider, controls which palette is active.
- **`palettes.ts`** (142 lines) — the actual palette definitions (colors) per colourway.

### `lib/`

- **`export.ts`** (46 lines) — serializes the current log to JSON for exporting off the phone (the file that gets pasted back into the skill).

### `data/`

- **`gym-profile.ts` / `.json`** — how each movement can be *loaded* in this specific gym (e.g., `bicep_curl` done as dumbbell, barbell, or pin-stack, each with a different base weight and load ladder/"rung" steps). Deliberately kept separate from the movement itself, since loading is a property of the movement *as prescribed at this gym*, not of the movement in general. Also encodes the three distinct "bar" types (plate-loaded EZ bar, Smith machine, etc.) so an empty bar can still be logged correctly.
- **`movement-library.ts` / `.json`** — the catalog of movement patterns: id, target muscle, display name, how to spot the machine on the gym floor (`spotIt`), and static form cues/variant warnings. Static properties of the movement live here; anything that changes week-to-week (like a coach note) lives in the Plan instead.

## Sheet-gesture bug call chain

The live call chain relevant to the current branch:

`hero-card.tsx` (opens sheet)
→ `exercise-sheet.tsx` (450 lines, currently modified — keyboard dismissal, snap points, exit animations)
→ `ui/dialog.tsx` (generic sheet/modal primitive it's likely built on)
→ `store/set-editing.ts` (the in-sheet form state)
