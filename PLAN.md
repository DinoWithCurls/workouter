# Plan

Where GymTracker goes next, in four moves. Nothing here is built — see
`PROGRESS.md` for what is, and `CONTEXT.md` for the canonical vocabulary.

1. **Fix the nomenclature** — the language is muddled and the model is wrong.
2. **Close the loop in-app** — stop making the human be the integration layer.
3. **Make it customisable** — one person's body is currently welded into the schema.
4. **Make it platform-agnostic** — Android-only today, by choice, not by design.

They're in this order for a reason. Renaming is cheapest now and never gets
cheaper. The loop and the customisation both touch the Plan/Log contract, so
they want the vocabulary settled first. Platform comes last because it's the only
one that's purely additive.

---

## 1. Fix the nomenclature

Pure vocabulary and modelling. The app's behaviour barely changes; the JSON
contract does, so the skill moves in lockstep.

**And lockstep is expensive, which decides how this ships.** The skill isn't in this
repo — it has to be installed on **claude.ai and in Claude Code separately**, so one
contract change costs an app release plus two manual reinstalls, and either surface
can go stale on its own. Two rules follow:

- **Batch every contract change into one bump.** Nomenclature, effort units, load
  basis, ordering and effective load go together or the distribution cost is paid
  four times for one change's worth of value.
- **Version the contract first.** `PlanSchema` has no `schemaVersion`, so a plan from
  a stale skill doesn't fail — it imports clean, with the new fields defaulted, and
  quietly means something else. That is worse than a rejected paste. (`BUGS.md` §6.)

### 1a. Renames

| Today | Becomes | Why |
|---|---|---|
| `patternId`, `MovementPattern` | `movementId`, `Movement` | "Pattern" is jargon nobody says out loud |
| `spotIt` | `howToSpot` | Says what it is |
| `WeekDraft`, `ExerciseDraft` | `WeekLog`, `Result` | They aren't drafts. Nothing is ever "committed" |
| `"couldn't complete"` | `"failed"` | A space and an apostrophe inside an enum value is hostile to every consumer that isn't JavaScript |
| `GymTracker` / `workouter` | one name | The app has two, including in its storage keys |

### 1b. Session ≠ Day

The most damaging muddle in the model. `dayNumber` conflates **what you do** (a
Session — "Shoulders & Traps") with **when you do it** (a calendar day). Every
scheduling bug so far has come from that seam, and it's what makes the training
schedule impossible to generalise in step 3.

`days[]` → `sessions[]`. A Plan stops asserting "there are exactly 5 days" and
instead has as many Sessions as the person actually trains.

Worth an ADR when decided: hard to reverse, changes the contract, and a future
reader will wonder why the app tracks Sessions rather than weekdays.

### 1c. Effort has a unit

The model cannot honestly represent a plank. `targetReps` is a **string** holding
`"12-15"`, `"15"`, `"20s"` *and* `"20min"` — reps, seconds and minutes in one
field — while a logged set's `reps` is a **number** that silently means seconds
for a plank and minutes for a treadmill walk. It works only because one person
knows what he meant.

A Movement should declare how it's measured (`reps` or `duration`). Targets and
sets then carry the unit honestly, the stepper can label itself `REPS` or
`SECONDS`, and the coach can reason about a plank without guessing.

### 1d. Order is load-bearing, and nothing in the loop treats it that way

Exercise order decides a session. Curls before rows means the rows are trained on a
spent bicep, and that is exactly what happened in week 1: the curls were prescribed
last, were done first to save time, and the rows collapsed. Read from the Log alone
that looks like "rows too heavy," and the obvious fix — strip weight off the rows —
is precisely wrong. The only lift marked `easy` was the straight-arm pulldown, the
one pull needing no biceps, done last and most tired. The signal is in the data; the
explanation isn't.

The app is not innocent here, but nor is it the whole story. It *does* render the
day in plan order, as an accordion. The failure is spread across all three parts of
the loop:

- **The Coach never decides the order.** `SKILL.md` has no rule about sequencing —
  no "compounds before isolation", nothing. The array order is an accident of
  drafting, not a prescription.
- **The app can't explain the order.** Position is the only carrier, and every list
  is in *some* order. There's no numbering, no "up next", and no rationale field.
  Worse, `coachNotes` — the one place the Coach could say "curls last, on purpose" —
  renders only on Day 1.
- **The Log can't record what happened.** No performed position, so a reordered
  session is indistinguishable from an obedient one.

So: give the Coach a rule, give the Plan a place to say *why* an exercise sits where
it does, show that on the card, and have a Result carry the position it was actually
performed at — one integer that falls out of the logging order the app already knows.

**Convey — never enforce.** Deviating is legitimate. Skipping a movement, cutting a
load, reordering around a busy machine or a short lunch break are all things a
person will reasonably do, and the app has no standing to argue. Its job is to make
the intent legible *before* the session and reality legible *after* it, so the Coach
diagnoses the week instead of guessing. An app that nags is an app that gets lied to.

### 1e. A load has a basis, and bodyweight is part of it

**This one is a safety bug, and it has already fired.** On 14 July the plan said
`20` for the chest-supported row. It was read as *per side*, a 20 kg plate went on
each end, and the set was trained at 40 kg of plates. Harmless on a row. **On a leg
press, with a knee, it would not have been.** The failure is in the *Plan*, not the
Log: the Coach emitted a bare `20` and had no way to say what it meant.

`targetWeightKg` and `weightKg` are bare numbers. For a dumbbell the number is the
dumbbell; for a pin stack it's the pin; for a plate-loaded machine it could be
per-side, total plate load, or total including the carriage — and nothing in the
app, the schema, or the plan says which.

**Basis is a property of the gym, not of the movement.** The tempting fix — put it
on the Movement, next to the measurement unit — welds one gym's hardware into a
library every user gets. `chest_supported_row` is plate-loaded here and a pin stack
elsewhere. A confidently-wrong `kg (total plates)` label is worse than today's
visible ambiguity. So **measurement belongs to the Movement; basis and increment
belong to an equipment profile.** Two fixes, not one. (`BUGS.md` §0a.)

**And the number itself is wrong for bodyweight movements.** The load on an assisted
pull-up is `bodyweight − assist`; on a weighted one it's `bodyweight + added`. The
app stores the *assist* — a number that must go **down** as you get stronger, in the
same field, with the same name, as every load that goes up. So the progression rule
(*"easy → increase load"*) ratchets it the wrong way forever, plain bodyweight
movements log as `0 kg`, and `bodyweightKg` sits on the Log connected to nothing.

**Record effective load and all three close at once**, with no special case: an
assist falling 40 → 35 → 30 becomes visible progress toward an unassisted pull-up
instead of a load mysteriously going down. (`BUGS.md` §0d.)

Machine base resistance stays deliberately unmodelled — it's unknowable and it
cancels out when comparing a machine to itself. **Progression needs *comparable*
numbers, not *true* ones.** The fix is never to weigh the machine; it is to write
down the same kind of number every time.

---

## 2. Close the loop in-app

Today **the human is the integration layer.** Export the log, switch apps, paste
it to Claude, wait, copy the JSON back, switch apps, paste it into Import. That's
six steps and two context switches to do a thing the app could do in one tap.

The app calls Claude directly. "Get next week's plan" becomes a button.

**This does not make the app smart.** The rule stands: the app never decides what
to train. The `workout-plan-generator` logic moves into a system prompt the app
sends; the app still just displays and records. What changes is *who carries the
JSON between the two halves* — and it should never have been the person.

**The hard question is the API key.** It's now settled: **bring your own key**,
and **no auth flow, ever.** The person pastes an Anthropic API key into Settings;
it's stored on-device and used directly. The app stays backendless, free to run,
and local-only. It costs them a signup with Anthropic, and that is the price.

A thin proxy is **ruled out**, not deferred. Without accounts a proxy is an open
relay on someone else's API bill, so it *requires* the auth flow — which is the
one thing we're not building. It also means a backend to run and the end of the
local-only promise. Three costs to dodge one signup.

**Copy-paste stays regardless.** Import and Export are the escape hatch when
there's no signal, no key, or no money, and they cost nothing to keep. The direct
call is a convenience layered on top of the loop, never a replacement for it.

Pick the model at implementation time, not from memory — check the current
lineup then.

Also worth doing here: the app should send the **Log and the Profile together**,
which is exactly what step 3 produces.

---

## 3. Make it customisable

The app isn't single-user because it lacks a login. It's single-user because
**one person's body is welded into the schema.** Their knee is a first-class
field (`kneeCaution`, `kneePain`, `kneeSensitive` — 31 usages). Their training
week is a constant in `src/store/days.ts`. Their bodyweight, goals and split live
in the *coach's* `SKILL.md`, not in the app at all.

Someone with a bad shoulder, a four-day split, or a preference for pounds has
nowhere to put any of it. **Using this app as someone else currently means
editing the Claude skill.** That, not any missing feature, is the real barrier to
a second user.

- **The app gains a Profile:** bodyweight, weight unit, goals, limitations,
  training schedule. It's the app's data, not the skill's.
- **Generalise the knee.** A *Limitation* is a named body part. Movements declare
  which joints they load; the coach flags cautions for the joints *this* person
  listed; the log reports pain by site. The word "knee" leaves the schema
  entirely.
- **Generalise the schedule.** Which weekdays you train, and which session lands
  on each. The hardcoded `WEEKDAY_TO_DAY_NUMBER` disappears (this is why 1b comes
  first).
- **Weight units** fall out almost free once the unit isn't welded into the field
  name.
- **`SKILL.md` stops hardcoding one person** and reads the Profile it's handed.
  The skill becomes generic; the person becomes data.

Done properly, a second person needs no code change and no skill edit. They fill
in a profile.

---

## 4. Make it platform-agnostic

Android-only was a deliberate call on day one, not an accident — but the choices
it justified need revisiting rather than inheriting.

- **iOS.** The main casualty is `NativeTabs`, which renders a real Material
  bottom nav on Android and a UIKit tab bar on iOS. That means the design
  language forks. Decide once: either hand-roll an MD3 tab bar so both platforms
  look like the same app, or let each platform be native and accept that they
  won't. There's no free answer; pick deliberately.
- **Fonts.** Android's system font is Roboto, which is why the app currently
  loads no font at all. iOS gives you SF, and the MD3 type scale wasn't drawn for
  it. Either ship Roboto or accept the drift.
- **File sharing** needs the `expo-file-system` `enableFileSharing` plugin (it's
  already configured, but untested on iOS).
- **Web** is nearly free with Expo, and would be genuinely useful for reviewing
  history on a laptop — but it's a *review* surface, not a logging one. Don't let
  it drag the mobile UX toward a lowest common denominator.

---

## Explicitly not doing

Out of scope on day one, out of scope still. This is the list that keeps a sharp
tool from turning into another abandoned fitness app.

- Plan generation logic *in the app*. Step 2 moves the plumbing, not the brain —
  the coach still decides what to train.
- Auto-progression suggestions in the app. Same reason.
- Accounts, cloud sync, social, streaks, badges.
- Nutrition and calorie tracking.
- Ads, analytics, telemetry of any kind.

---

## The one hard constraint

**The app and the skill share a contract.** Any schema change ships to both at
once, or plans silently stop importing. The movement library currently exists in
*four* places — the app, the source-of-truth JSON, the skill zip, and the
installed skill — and one edit means four updates. That has already been missed
once. Collapsing it to a single source is a prerequisite for step 1, not a
nice-to-have.
