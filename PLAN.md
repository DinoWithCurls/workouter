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

**The hard question is the API key**, and it collides head-on with the original
"no backend, no accounts, nothing leaves the device" constraint. Three options,
in order of preference:

- **Bring your own key.** The person pastes an Anthropic API key into Settings;
  it's stored on-device and used directly. Keeps the app backendless and free to
  run, and the person pays for exactly what they use. Costs them a signup.
- **A thin proxy.** A tiny server holds the key. Now there's a backend to run, a
  bill to pay, and abuse to prevent — and it breaks the local-only promise.
- **Keep copy-paste as the fallback.** Whatever else happens, the Import and
  Export screens stay. They're the escape hatch when there's no signal, no key,
  or no money, and they cost nothing to keep.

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
