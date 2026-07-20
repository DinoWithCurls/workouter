# Bugs — what breaks when this leaves one person's head

A catalogue, not a plan. Nothing here is scheduled; `PLAN.md` holds the plan. This
file exists so that none of it is rediscovered the hard way.

The app works today because one person is holding it together. He knows his
pulleys move in 5 kg, that "the knee" means his left one, that week 3 followed
week 2 without a gap, and what he actually loaded onto the row. **None of that is
written down anywhere.** Every item below is a place where the app records a
number whose meaning lives outside the document.

That is not one bad field. It is the schema.

---

## 0. The ones that change the shape of the fix

These aren't extra bugs to add to the pile. They're load-bearing, and each one
breaks a fix that looked obvious before it was checked against the code.

**A note on deviation, because it decides what these fixes may do.** The app is
still being built and tested on its author. He will skip a movement, cut a load,
or reorder a session, and he is right to — he knows his limits and the app does
not. **Deviation is legitimate input, not user error.** So nothing below may be
fixed by constraining what he's allowed to do. The app's job is to make the
Coach's intent legible *before* the session and reality legible *after* it. An app
that nags is an app that gets lied to, and a log that is lied to is worthless.

### 0a. Loading basis is a property of the gym, not of the movement

The tempting fix, and the one that was nearly adopted: *"A Movement declares how it
is measured and how it is loaded."* One declaration, driving both what a Plan may
say and what the logging UI asks for. Three bugs closed with one change.

**Half of it is right.** Reps vs seconds *is* intrinsic to the movement — a plank
is timed everywhere on earth. That half is `PLAN.md` §1c and it stands.

The **loaded** half is wrong. Basis is a property of **the machine in front of
you**, not of the abstract movement:

| Movement | Here | Somewhere else |
|---|---|---|
| `chest_supported_row` | plate-loaded — basis genuinely ambiguous | pin stack — basis trivially unambiguous |
| `lat_pulldown` | pin stack, 5 kg increments | band, or a plate-loaded tower |
| `bicep_curl` | dumbbells, 2.5 kg | a stack, or a barbell in 1.25 kg jumps |

Declare the basis on the Movement in a **bundled, shared** library and you weld
one gym's equipment into a file every user gets. The second user's pin stack then
renders a confident `kg (total plates)` label — the same bug as today, except now
the label makes it *look* authoritative. False precision is worse than visible
ambiguity.

**Basis and increment belong to an equipment/gym profile. Measurement belongs to
the movement.** They are two fixes, and it is tempting to merge them into one.

**Caveat, and it matters right now:** the whole argument above turns on a *second
user*. There is exactly one, and he is still building the thing. Putting equipment
on the Movement today is wrong in the long run and cheap in the short run — and the
long run can be a later refactor, as long as this is written down and nobody
mistakes the shortcut for the model.

**The coach already knows this, and has nowhere to put it.** Week 1's plan carries
three separate schema holes patched with prose:

- `assisted_pullup` — *"This number is ASSIST weight — higher makes it easier."*
- `plank` — *"Log reps as seconds held."*
- `incline_walk_cycle` — `targetReps: "20min"`

A loading basis and two units, all smuggled through `notes` because there is no
field for them. And on the other end of the contract, the human did the same
thing: week 1's curl carries `notes: "2.5, 5, 7.5kg"` next to a `weightKg` that is
none of those. **When both parties are writing the real data into the comment
field, the schema has already lost.**

Note also where the coach *didn't* patch: `chest_supported_row` got no basis
disclaimer at all, because nothing tells the coach that row is plate-loaded. It
warned about the one basis it happened to know and missed the one that mattered.

### 0b. Order is shown, but never *said* — and nobody ever decided it

**This is the cause of the ordering bug, and it has been misdiagnosed twice.**

Earlier drafts of this file, of `PLAN.md`, and of a third planning doc since deleted
all asserted that week 1's pull day went curls-first *because the lat machine was
busy*. **Nobody observed that. It was invented** — a plausible gym story written
down once and then cited three times as evidence.

What actually happened: **the plan was read as a list of workouts available today,
not as a sequence.** The curls were prescribed last; they were done first to save
time. Nothing told him that was the wrong move.

The obvious second guess — "the app renders it as an unordered checklist" — is
**also wrong**, and the code says so. `src/app/index.tsx:147` maps
`day.exercises` in array order, top to bottom, and the cards are an *accordion*:
one expanded at a time, defaulting to index 0. The app does present the plan in
order. The order is on screen.

The bug is narrower and more interesting. **Position is the only thing carrying the
order, and position is a weak signal** — every list is in *some* order, and most
lists can be done in any order. Nothing distinguishes "these happen to be listed
this way" from "the curls are last *because* they will cost you the rows." Missing:

- no numbering, no "up next", no sense of a current exercise;
- no marker that any exercise's position is load-bearing;
- **no rationale, anywhere** — and this is the real hole.

**And the one place the Coach could explain itself is switched off.** `coachNotes`
is plan-level, and `src/app/index.tsx:140` renders it **only when
`selectedDay === 1`**:

```tsx
{plan.coachNotes && selectedDay === 1 ? ( ... ) : null}
```

Days 2–5 never show it. `SKILL.md` leans on `coachNotes` for exactly the things
that must survive to the gym floor — knee cautions (line 106), why a load changed
(line 78), why a week is a deload — and **four days out of five, the app silently
drops all of it.** Week 1's pull day was **Day 2**. An ordering rule written in
`coachNotes` could not have reached him.

**And it wouldn't have been written anyway.** `SKILL.md` contains **no ordering
rule of any kind** — no instruction that compounds precede isolation, no statement
that the sequence means anything. So the array order isn't a considered
prescription that the app failed to convey. **Nobody ever made the decision.** The
coach emits exercises; the order falls out of how it happened to write them.

So this is three failures stacked, not one:

1. **The Coach doesn't decide the order** (`SKILL.md` — no rule).
2. **The app can't explain it** (`coachNotes` hidden on 4 of 5 days; per-exercise
   `notes` render, but nothing tells the coach to put ordering rationale there).
3. **The Log can't record what actually happened** (§4).

**Fix all three, and convey ≠ enforce.** See the note at the top of §0. Locking
exercises behind one another would be the wrong fix: a busy machine, a short lunch
break, or a bad knee are all legitimate reasons to reorder. Make the intent legible,
make the cost visible, record the reality, get out of the way.

### 0c. The app fabricates sets that were never performed

Every other bug in this file *loses* meaning. This one **invents data**, which is
strictly worse: a missing set is visible, a fabricated set is indistinguishable
from a real one.

**"+ Add set" does not add a row to fill in. It logs a set immediately.**

```ts
// src/components/exercise-card.tsx
onPress={() => {
  const last = draft.sets[draft.sets.length - 1] ?? { ... };
  onLogSet(last);          // straight into draft.sets — logged, "performed"
}}
```

It copies the previous set and commits it as real. There is no such thing as an
empty extra row: `setRowsFor` derives `rowCount` from
`Math.max(targetSets, logged.length)`, so a row beyond `targetSets` cannot exist
unless it is already logged. The data model leaves "+ Add set" no honest option.

**And the removal path is a trap.** `removeSet` works and is correctly wired, but
it is hidden behind the ✓, and `commitRow` overloads that one control three ways:

| Row state | ✓ does |
|---|---|
| logged, steppers untouched | **delete the set** |
| logged, steppers touched | **save the edit** |
| not logged | log it |

There is no delete affordance — no minus, no swipe, no long-press. The only clue
is an `accessibilityLabel` reading *"tap to undo"*, which a sighted user never
sees. So the natural response to an unwanted row — poke at it — **sets `pending[i]`
and silently disarms the only delete button in the UI.** `clearPending` runs only
after a commit, so there is no route back to "untouched": every subsequent ✓
re-saves the row instead of removing it.

**This already corrupted the record.** Week 1's chest-supported row is logged as
`5, 5, 5, 15`. The fourth set was an accidental "+ Add set" (arriving as
`{20, 5}`), followed by a failed attempt to remove it that bumped the rep stepper
and re-committed it as `{20, 15}`. **That set was never performed.**

It then propagated: a since-deleted planning doc read the phantom as evidence the
row was "badly under-prescribed and should go up substantially" — an argument for
loading *more* weight onto a movement, sourced from a set the app made up. **The bug
reached the training decision.**

**Do not try to repair the week-1 log.** It is a build-phase artefact from before
the ✓ overload and the load basis were fixed, and it is not worth reconstructing.
The clean log arrives once those two land. Nothing in this file, and no plan, should
be reasoning from week 1's numbers.

### 0d. The app stores the wrong number for `assisted_pullup`

**The load you actually lift on an assisted pull-up is `bodyweight − assist`.** That
is the number that matters, the number that must go up over time, and the number the
app does not have.

What the app stores is the **assist** — the stack setting. It is a *subtrahend*, not
a load, and it must go **down** as you get stronger. Everything downstream is built
on the opposite assumption:

- **`SKILL.md` Case B** — *`"easy"` and reps hit → increase load ~2.5–5%.* Applied
  to the assist, an easy set prescribes **more** assist, which keeps it easy, which
  prescribes more assist. It ratchets away from the goal, indefinitely.
- **The app renders it as a plain `35 kg`** (`targetWeightKg: 35`), identical to
  every real load on screen.
- **Nothing in the schema marks it.** The one movement in the library whose number
  runs backwards is stored in the same field, with the same name, as the ones that
  don't.

**The fix is not to special-case the progression rule.** Inverting the rule for one
`patternId` leaves the same landmine for the next machine that works this way, and
leaves the *stored* number still meaningless — `35` tells you nothing about whether
this person is getting closer to a pull-up.

**The fix is to record effective load.** `bodyweight − assist` for an assisted
pull-up; `bodyweight + added` for a weighted one; `bodyweight` for a plain one. Then
"easy → increase load" is simply *true*, with no special case, and the progression
is legible: an assist falling 40 → 35 → 30 against a steady bodyweight is visible
progress toward an unassisted pull-up. Today it looks like the load going *down*.

**This ties directly to two bugs in §1** that look unrelated and aren't:

- bodyweight movements log as `0 kg`, so a 91 kg pull-up and a 60 kg pull-up are the
  same row;
- `bodyweightKg` is already on the Log and **nothing connects it to anything**.

Effective load is the missing term that needs all three. Fix it once.

This has not fired yet only because Day 5 has never been trained.

### 0e. The Log does not carry what the Plan asked for

`SKILL.md` instructs the coach to progress based on *"`difficulty` and whether all
`targetReps` were hit across all sets."*

`LogExerciseSchema` (`src/schema/index.ts`) contains: `patternId`, `setsLogged`,
`completed`, `difficulty`, `notes`.

**There are no targets in it.** No `targetReps`, no `targetWeightKg`, no reference
to the plan it came from. The coach's central progression rule depends on data the
document it is told to read does not contain. It only works because the human is
the integration layer — the Plan is either in the same conversation or in his
memory.

This has already caused silent, undetected drift. Comparing week 1's plan against
week 1's log, **five of the six movements on Day 2 were trained at a load other
than the one prescribed** — and the log records not one of them as a deviation:

| Movement | Prescribed | Trained | Logged as a deviation? |
|---|---|---|---|
| `lat_pulldown` | 30 | 25 | no |
| `seated_cable_row` | 30 | 25 | no |
| `chest_supported_row` | 20 | 40 (misread as per-side) | no |
| `bicep_curl` | 8 | ~2.5 / 5 / 7.5 | no — the truth is in `notes` |
| `hammer_curl` | 8 | 5.5 | no |
| `straight_arm_pulldown` | 15 | 15 | n/a — the only one trained as written |

The seated cable row is the sharp end. It is logged `"couldn't complete"` at
**25 kg — a load 5 kg *below* what was asked for.** A coach reading only the Log
sees "failed at 25", and dutifully drops the next prescription to ~22.5. It cannot
see that 30 was requested, that 25 was a unilateral cut, or that the sets were
performed on a pre-exhausted bicep because the curls — prescribed last — were
trained first (§0b).

Paste that log into a fresh conversation and the 30 is gone permanently. Every
deviation ratchets the plan downward, invisibly, forever.

---

## 1. Load, effort, and the numbers themselves

- **`targetWeightKg` / `weightKg` have no basis.** A bare number. Total, per-side,
  total-including-carriage, pin setting — nothing says which. See §0a for where the
  basis has to live. It is a **safety** bug: on 14 July a prescribed 20 was read as
  per-side and trained at 40 kg of plates. Harmless on a chest-supported row. Not
  harmless on a leg press, with a knee.

- **`WEIGHT_STEP = 2.5` is a single global constant** (`src/components/exercise-card.tsx:14`),
  applied to the weight stepper on **every** movement. Its comment — *"Machine and
  dumbbell increments are rarely finer than this"* — answers the wrong question. The
  problem is not that machines are *finer* than 2.5; it is that many are **coarser**.
  The pulleys here move in 5 kg, so the stepper cheerfully produces `27.5` on a
  stack that can only make 25 or 30.

  The fix is not "set it to 5". **The increment cannot be derived at all**: the
  movement library has 27 patterns whose fields are `id`, `muscle`, `name`,
  `spotIt`, `youtube`, `cues`, `kneeSensitive` — and **no equipment field**. Nothing
  in the data distinguishes a dumbbell from a pulley from a plate-loaded machine,
  so nothing in the app can know the right step. Same missing concept as §0a.

  The real increments here, none of which the app knows:

  | Equipment | Movements (examples) | Increment |
  |---|---|---|
  | Dumbbell | `shrug`, `goblet_squat`, `hammer_curl` | 2.5 kg |
  | Pin stack / pulley | `lat_pulldown`, `seated_cable_row`, `triceps_pushdown`, `cable_crossover`, `cable_crunch` | 5 kg |
  | Plate-loaded | `chest_supported_row` | whatever plates exist; and a per-side plate moves the total by **2×** |
  | Assistance stack | `assisted_pullup` | stack increment, sign inverted |
  | Bodyweight | `plank`, `side_plank` | meaningless — the stepper is shown anyway |
  | Cardio | `incline_walk_cycle` | meaningless — and its "reps" are minutes |

- **The increment guardrail is bypassable by the path actually used.** `Stepper`
  lets you tap the number and type freely; `commit()` accepts anything passing
  `Number.isFinite(parsed) && parsed >= min`. Week 1's curl is logged at **5.5 kg**,
  which a 2.5 step cannot reach from 0. It was typed. The one constraint in the UI
  is optional.

- **`targetReps` is a string** holding `"12-15"`, `"15"`, `"20s"` *and* `"20min"`.
  A logged plank's `reps: 30` silently means seconds. Anything computing volume as
  weight × reps is multiplying by time. (`PLAN.md` §1c.)

- **Bodyweight movements log as `0 kg`.** `weightKg: exercise.targetWeightKg ?? 0`
  (`src/components/exercise-card.tsx:258`). A 91 kg pull-up and a 60 kg pull-up are
  the same row. `bodyweightKg` is already on the Log and nothing connects it.

- **Assistance is unrepresentable.** `LoggedSetSchema.weightKg` is `nonnegative()`
  and `Stepper` defaults `min = 0`. `assisted_pullup` at −20 kg of assistance cannot
  be expressed. Weighted (+10) and assisted (−20) collapse into one unsigned field.

- **`kg` is baked into every field name** — `weightKg`, `targetWeightKg`,
  `bodyweightKg`. Supporting lb is a schema break, not a setting.

---

## 2. Hardcoded person

- ~~**The knee is in the type system.**~~ *Half fixed, 2026-07-20.* `kneeCaution`
  is gone from `PlanExercise` and `kneePain` from `LogExercise`, along with the
  KNEE CAUTION chip — which was doing active harm, making a feared movement
  easier to skip. Caution now travels as prose in `notes`, and a bad exposure as
  `difficulty` + `notes`, both of which work for a shoulder or a back too.
  `kneeSensitive` stays in the *library*, where it is a fact about a movement
  rather than a fact about one user. **Still open:** there is no way for a user
  to *state* their own constraint — that model is unbuilt.

- **The profile lives in the skill's prose, not in any data contract.** 91 kg,
  189 cm, the knee, the goal ordering, the 5-day split — all markdown in `SKILL.md`.
  A second user means forking the skill. The app never tells the coach who it is
  talking to.

- **Exactly five days, enforced as a hard error.** `PlanSchema` carries
  `.length(5, 'a plan must contain exactly 5 days')`. A 3-day or 6-day user cannot
  *import a plan at all* — it fails validation before it reaches the screen.

- **The training week is a lookup table.** `src/store/days.ts` hardcodes
  Mon/Tue/Wed/Fri/Sat, with Thursday and Sunday as rest. Train Day 2 on a Thursday
  and the app insists it is a rest day and there is no "today". (This is the
  Session ≠ Day muddle in `PLAN.md` §1b, wearing work clothes.)

---

## 3. Hardcoded gym

- **The movement library is closed.** `patternId` validates against
  `PATTERN_IDS.includes(id)`. The coach cannot prescribe anything the app does not
  ship a diagram for; adding a movement requires an app release. A user training at
  home has a library that is partly fiction and no way to extend it.

- **`patternId` conflates movement with equipment.** `lat_pulldown` presumes a
  cable tower. `chest_supported_row` presumes a pad and a machine. The id is doing
  two jobs, which is why §0a and the `WEIGHT_STEP` problem have nowhere to attach.

---

## 4. Time and identity

- **`week` is a bare integer.** No date range. Skip a week, repeat a week, or
  return after a month off, and the coach cannot tell — the number simply jumps.

- **`loggedAt` is one date for the whole week** — the day you *exported*, not the
  days you *trained*. There is no per-session date anywhere, which is also why
  ordering cannot be reconstructed even in principle.

- **The Log has no order.** Week 1's pull day was trained curls-first — they were
  prescribed last, and were moved up to save time, because the app gives no sign
  the order is a prescription (§0b). The rows that followed collapsed. Read from
  the Log alone, "rows too heavy" is the obvious reading and the wrong one.
  Recording the performed position is the *back half* of that fix; conveying the
  intended order is the front half. (`PLAN.md` §1d.)

- ~~**Export silently destroys history.**~~ **Withdrawn — this was never a bug.**
  `shareLog` writes to **`Paths.cache`** (`src/lib/export.ts:26`), an ephemeral
  staging file that exists only for the duration of the share sheet. The history
  lives in AsyncStorage and is never touched. Deleting and rewriting the scratch
  file before re-sharing it is correct. Exporting week 1 twice loses nothing.

  Recorded rather than deleted, because it is **the third** confidently-stated
  cause in these docs that nobody checked — see the note at the end of this file.
  The tell was the same each time: a plausible mechanism, written down with a
  file and a line number, which nobody ran.

---

## 5. Smaller, but real

- **`completed` and `difficulty` overlap and can contradict.** Two fields encoding
  the same thing; the skill branches on both; nothing enforces consistency.

- **`"couldn't complete"`** — a space and an apostrophe inside an enum value.
  (`PLAN.md` §1a.)

- **`coachNotes` is rendered on Day 1 only.** `plan.coachNotes && selectedDay === 1`
  (`src/app/index.tsx:140`). It is a **plan-level** field — nothing about it is
  day-specific — and `SKILL.md` is told to put knee cautions (line 106), load-change
  rationale (line 78) and deload explanations (line 78) in it. On days 2–5 the app
  throws all of that away without a word. The coach writes to a field the app mostly
  doesn't show. (See §0b — this is why an ordering rule could not have helped.)

- **`notes` is the escape hatch for everything the schema cannot say.** Week 1's
  curl carries `notes: "2.5, 5, 7.5kg"` — the truth, in free text, next to a
  `weightKg` that is not it. When the humans start writing the real data into the
  prose field, the schema has already lost.

- **Device-local weekday.** `dayNumberForDate` reads `new Date().getDay()`. Travel,
  or train near midnight, and the day flips.

---

## 6. Shipping the contract is expensive, and nothing detects a mismatch

The Plan/Log JSON is a contract between two halves that **ship separately, by
different means, to different places.** This is not a detail — it is the constraint
that governs how every other fix in this file is allowed to land.

- The **app** ships as an APK.
- The **skill** is not in this repo. It lives in `~/.claude/skills/`, and it has to
  be installed **on claude.ai and in Claude Code separately** — two surfaces, each a
  manual install, each able to be stale independently of the other.
- The **movement library** exists as `src/data/movement-library.json` and as the
  skill's `references/movement-library.json`. (Diffed on 14 July 2026: currently
  **identical**. That is luck, not a mechanism.)

So one schema change costs an app release, a skill edit, and a reinstall on two
surfaces — and a half-updated coach on claude.ai will keep emitting last month's
plans without knowing.

**Two consequences.**

**Batch the contract changes.** Load basis, effort units, ordering, and effective
load are all one bump, not four. Four bumps is four rounds of that distribution
cost, four chances to leave one surface stale, for one change's worth of value.

**There is no version on the contract, and there should be.** `PlanSchema` carries
`week`, `phase`, `generatedAt`, `coachNotes`, `days` — **no `schemaVersion`.** So an
old skill's plan doesn't fail loudly against a new app: it imports *successfully*,
with the new fields absent and defaulted, and quietly means something different. A
plan whose `20` was written under the old basis and read under the new one is not a
failed import — it is a wrong prescription that looks fine. **Version the contract
before changing it**, so a stale skill is a visible error rather than a silent
mis-load.

---

## 7. The React is undisciplined

Nothing here is a wrong *answer* — the app works. These are places where it works by
luck of scale: the lists are six items long, so the waste is invisible. They are
listed because the fixes are mechanical, and because they get harder once the schema
work lands on the same files.

**None of this is why the APK is 100 MB.** Fix every item below and you get a
faster, cleaner app of exactly the same size. Size is a build-config problem — see
§8. Keep the two conversations apart.

### 7a. The Context re-renders the whole app on every stepper tap

`StoreProvider` (`src/store/store.tsx:183`) puts `plan`, `draft`, `weeks` **and all
nine actions** into one `useMemo` keyed on `[ready, plan, draft, weeks, …]`.

Log a set → new `draft` → new context value → **every consumer of `useStore()`
re-renders.** Every other exercise card on the day, the day selector, the header.

The actions are stable and the state is not, so they should not share an identity.
Split them: an actions context that never changes, and a state context that does.

### 7b. Nothing is memoized, and every prop is a fresh closure

`ExerciseCard` is not `React.memo`'d — and it would not help if it were, because
`src/app/index.tsx:154` hands it `onLogSet={(set) => logSet(selectedDay, i, set)}`, a
new function identity on every render.

Compounded with §7a: typing one character into a notes field re-renders all six
cards on the day, each rebuilding its rows and its diagrams. It survives because six
is a small number.

### 7c. Theme values are inlined into style arrays, ~110 times

```tsx
style={[styles.card, { backgroundColor: colors.surfaceContainer, borderRadius: shape.xl }]}
```

31 occurrences in `import.tsx`, 30 in `exercise-card.tsx`, ~110 across the app. Each
one allocates a fresh object on every render, and each one defeats any memoization
placed above it.

The RN idiom is a themed-style factory memoized on the theme, so the styles are
built once per theme rather than once per render. **This is the most repeated smell
in the codebase, and the most mechanical to fix.**

### 7d. A side effect inside a state updater

```tsx
// src/store/store.tsx:106
setWeeks((prev) => {
  const merged = ...;
  AsyncStorage.setItem(K.weeks, JSON.stringify(merged));   // ← side effect
  return merged;
});
```

Updater functions must be pure. React is explicitly allowed to invoke them twice —
StrictMode does, concurrent rendering can — which double-writes to storage. It works
today. It is the kind of thing that stops working during an upgrade, at which point
nobody will remember this line.

### 7e. Smaller, but real

- **No error boundary anywhere.** One render throw is a white screen, and the moment
  it matters is mid-set with a bar in your hands.
- **`ScrollView` + `.map()` everywhere**, no `FlatList`. Fine at six rows; it is
  simply not the idiom, and history grows without bound.
- **`check()` runs a full Zod parse on every keystroke** (`import.tsx:166`,
  `onChangeText={check}`). Paste a 10 KB plan, then type, and you re-validate the
  whole document per character.
- **`pending` is keyed by row index** (`exercise-card.tsx`). Index-as-identity, and
  removing a row shifts every row below it. Already caused one bug; currently
  defended by clearing all pending edits on removal, which is a mitigation, not a
  model.
- **Dead styles:** `copyErrors` (`import.tsx:429`), `label` (`stepper.tsx:124`).
- **`import.tsx` is 451 lines** — the largest file in the app, holding three
  components and a fixture string, for a screen used once a week.

### 7f. The comments narrate history instead of stating constraints

The good ones say something the code cannot: *"48dp is the MD3 minimum touch
target"*, *"targetWeightKg may be null for cardio"*. Keep those.

The bad ones explain **what the code used to do wrong** — there is a paragraph in
`exercise-card.tsx` recounting the old ✓-as-delete behaviour. That is a note to a
reviewer, not to the next reader, and it is already preserved in the commit message
and in §0c of this file. Delete on sight.

---

## 8. The APK is large, and the cause is delivery, not code

**Down to 44 MB** (confirmed 2026-07-20), from ~100 MB when this was written —
the architecture split in `expo-build-properties` did most of that. Still larger
than it should be, but no longer the headline problem it was.

**Measured, not guessed:** `assets/` is **1 MB** — all images, icons and splash
screens together. The JS bundle is small. So essentially all of the remaining
size is native code and runtime.

**Two dead ends, so nobody walks down them again.**

*"Run `gradlew assembleRelease` to minify it."* The `preview` profile **is already a
release build** — that is why it has no dev bubble and needs no Metro. EAS runs the
release variant; the JS is already minified and compiled to Hermes bytecode. A local
gradle run produces the same artefact at the same size. (It would also need
`expo prebuild` first — there is no `android/` directory; this is the managed
workflow.)

*"The 290 MB dev build is bad too."* It is supposed to be. A dev client bundles the
debug runtime, unminified JS, and the dev menu. Only the preview number is worth
attacking.

**Confirmed by unzipping the artefact** (build `22e998ff`, commit `534b593`, 14 July
2026). The APK is **104 MB** and carries **all four CPU architectures**:

| ABI | Native libs | Runs on his phone? |
|---|---|---|
| `x86_64` | 23.2 MB | no |
| `x86` | 23.0 MB | no |
| **`arm64-v8a`** | **21.7 MB** | **yes — this one** |
| `armeabi-v7a` | 15.0 MB | no |

**82.9 MB of native libraries, of which 21.7 MB is executable on the target
device.** The remaining **61.2 MB** is two x86 builds for emulators (which cannot be
run here at all) and a 32-bit ARM build for phones from a decade ago.

`buildArchs: ["arm64-v8a"]` alone takes the APK from ~104 MB to roughly **43 MB**.
Everything else is trimming what's left.

**The Play Store data point supports this, and is worth writing down because it
looks like a contradiction and isn't.** A previous app of the author's went from a
100 MB dev build to **18 MB on the Play Store**. Play ships an **AAB**, and Google
splits it per device — one architecture, one density. Same code, same minification;
the size came from the *delivery format*. Sideloading an APK gets no such split,
because the APK must run on whatever it is handed to. **Play Store is not being used
here** (it costs money), so that split has to be bought back deliberately.

**The fix, in order of payoff.** All three options verified against the SDK 57 docs
for `expo-build-properties`:

1. **`buildArchs: ["arm64-v8a"]`** — overrides `reactNativeArchitectures`. Worth
   ~61 MB on its own. Costs nothing: the only thing it breaks is x86 emulators, and
   there is no emulator here.
2. **`enableMinifyInReleaseBuilds`** (R8) and **`enableShrinkResourcesInReleaseBuilds`**
   — both off by default in Expo release builds. R8 can break code that relies on
   reflection, so this one genuinely has to be *built* to be believed.
3. **Drop the five unused native modules.** Never imported anywhere in `src/`:
   `expo-symbols`, `expo-glass-effect` (both **iOS-only** — pure ballast in an
   Android APK), `expo-image`, `expo-device`, `expo-web-browser`. All
   `create-expo-app` template leftovers. (`expo-constants`, `expo-font` and
   `expo-linking` are also unimported but are `expo-router` peers — leave them.)

**This must be its own branch.** All of it is native config, so it invalidates the
installed dev client — which is the only way anything gets tested here.

---

## The shape of it

Five things keep reappearing, and most of the list collapses into them:

1. **Equipment is not modelled.** It is the missing noun behind load basis,
   increments, bodyweight, assistance, and the closed library.
2. **The person is not modelled.** The knee, the split, the schedule, and the
   goals are constants in code and prose.
3. **The Plan→Log contract is one-way.** The Log cannot express what was asked,
   what was actually done, or in what order.
4. **Meaning is not carried with the number.** Basis, unit, and time all live in a
   head.
5. **The Coach cannot explain itself.** The app shows *what* to lift and is nearly
   silent on *why* — `coachNotes` is dropped on 4 of 5 days, ordering has no
   rationale field, and load basis, units and inversions are all smuggled through
   prose. Intent reaches the gym floor only when the person happens to remember it.

Those five are the model. **§7 (React) and §8 (size) are not** — they are ordinary
engineering debt, they are independent of each other, and they are independent of
everything above. Fixing all the React yields the same 100 MB APK; fixing the size
yields the same re-render storm. Do not let one become an excuse to defer the other,
and do not let either masquerade as progress on the model.

And one methodological note, earned the hard way — twice.

Three separate documents confidently repeated a cause, *"the lat machine was
busy,"* that **nobody ever observed.** It was a plausible story written down once
and thereafter cited as evidence, and it aimed the fix at the gym instead of at the
loop. The correction ("the app renders it as an unordered checklist") was **also**
invented, and survived until someone opened `src/app/index.tsx` and saw the
accordion. A third doc, now deleted, had already admitted fabricating a rule about
dumbbell increments that would have silently capped progression.

Three fabrications, same shape: a confident causal story, no observation behind it,
repeated until it looked like a fact.

**So: when this file states a cause, it must be able to say who saw it — the user,
or a file and line.** Everything else is a guess wearing a fact's clothes, and this
project has now shipped three of them into its own planning docs.
