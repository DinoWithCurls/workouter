# Domain glossary

The shared language for GymTracker and the `workout-plan-generator` Claude skill.
Terms here are canonical: code, JSON fields and UI copy should all use them.

Where today's code uses a different word, it's noted as **Code says**. Those are
drift, not alternatives — the canonical term is the one to move toward.

---

## The two halves

**Coach** — the `workout-plan-generator` Claude skill. Decides *what to do*:
writes the Plan, reads the Log, adjusts. All progression logic lives here.

**Tracker** — this app. Decides *nothing*. Shows the Plan, records what actually
happened, hands back a Log. It never invents training.

The two never talk directly. They exchange **Plan** and **Log** documents through
the person, who copies them back and forth.

---

## The catalogue

**Movement** — one entry in the fixed catalogue: Lat Pulldown, Leg Press. Knows
its name, the muscles it works, how to recognise the machine, its form cues, and
which joints it loads. Knows nothing about any particular person or week.

> **Code says** `pattern` / `patternId` / `MovementPattern`. "Pattern" is jargon
> nobody says out loud, and the library's own `name` field already calls these
> movements.

**Movement Library** — the whole fixed set of Movements. A closed list: the Coach
may only reference a Movement that exists in it, because the Tracker has no
diagram, no cues and no description for anything else.

**How to spot it** — the plain-English description of how to recognise a
Movement's machine on a gym floor. Distinct from Cues.

> **Code says** `spotIt`.

**Cue** — a standing form instruction for a Movement ("pull to your upper chest,
never behind the neck"). True every week, for everyone. Belongs to the Movement,
never to a Plan.

---

## The prescription

**Plan** — what the Coach prescribes for one Week. Composed of Sessions.

**Week** — a numbered training cycle, counting up from 1. Not a calendar week.
Week 4 is simply the fourth week of training.

**Session** — one visit to the gym: "Shoulders & Traps". A Plan has one Session
per training day. A Session is *not* a calendar day — Session 3 might happen on a
Wednesday, or on a Thursday if you were busy.

> **Code says** `day` / `dayNumber`. This is the most damaging muddle in the
> vocabulary: it conflates the thing you do (a Session) with when you do it (a
> Day), and every scheduling bug so far has come from that seam.

**Exercise** — one Movement in a Session, together with its targets: how many
Sets, how many Reps, how much Load, how much Rest. An Exercise is the Coach's
instruction for one Movement, this week.

**Target** — what the Coach asked for. Distinct from what happened.

**Rest Day** — a calendar day with no Session. Rest Days are not Sessions, are
not numbered, and are not skipped Sessions.

**Warmup** — not yet a concept either half of the system has. Raised as an idea
(suggesting a warmup ahead of a Session) but never built — listed here only so
future work names it consistently rather than inventing a second word for it.

---

## What actually happened

**Log** — what the person did in a Week. The Tracker's only output, and the
Coach's only input about reality.

**Result** — what happened for one Exercise: the Sets performed, how hard it was,
whether it was finished, any Pain. The counterpart to a Target.

> **Code says** `ExerciseDraft` / `WeekDraft`. These aren't drafts — they're the
> real, saved record. "Draft" implies something provisional that gets committed
> later, and nothing here ever does.

**Set** — one bout of an Exercise: a Load and an Effort (see below).

**Skipped** — a Session with no Result at all. A skipped Session is *omitted*
from the Log, never sent as an empty one. An empty Session would mean "showed up
and did nothing", which is a different and untrue story.

**Difficulty** — how the Exercise felt: `easy`, `moderate`, `hard`, `failed`.

> **Code says** the fourth value is `"couldn't complete"` — a string with a space
> and an apostrophe in it, which is hostile to every consumer that isn't
> JavaScript.

---

## Measurement

**Load** — how much resistance. Some Movements have none (a plank, a treadmill
walk); their Load is *absent*, not zero.

**Implement** — how a Movement is loaded *in this gym*: dumbbell, pin-stack
machine, plate-loaded machine, barbell, or an assist stack. Not a property of
the Movement — the same Movement can be loaded three different ways here
(Bicep Curl: dumbbell, barbell, or machine), each with its own Basis and Rung
ladder. The Plan names the Implement it intends; the Log records the one
actually used, since a swap at the rack is data, not a mysterious change in the
numbers.

> **Code says** `ImplementId` / `implement`, in `src/data/gym-profile.ts`.

**Rung** — one of the weights that actually exist for an Implement. A gym has a
ladder of weights, not a step size: dumbbells here climb in 2.5kg increments up
to 20kg and in 5kg increments above it. Rungs list the irregular part of the
ladder; above the top rung it continues forever by a fixed step. No ceiling is
ever recorded — nobody has looked at the top of the rack, and a guessed
ceiling would silently cap progression while looking like a safety rule.

> **Code says** `rungs` / `beyondStep`, and `nextRung` / `prevRung` /
> `snapToRung` in `gym-profile.ts`. `snapToRung` ties round DOWN — a safety
> decision, since it decides what lands on a knee-sensitive Leg Press.

**Basis** — what an Implement's number actually means. A plate-loaded
machine's number is every plate on it, both sides, added together; a
barbell's is the plates only, the bar itself uncounted (bars here run 5–20kg
and are unreliably marked); a pin stack's is the pin setting. Comparing two
Sets only makes sense when their Basis is the same.

> **Code says** `basis`, currently a label string only — nothing yet stops two
> Sets logged on different Implements from being compared as if they shared a
> Basis. Flagged, not fixed.

**Effort** — how much of the Movement was done in one Set. Its unit depends on
the Movement, and this is the distinction the current model is missing entirely:

- **Reps** — countable repetitions. A lateral raise.
- **Duration** — time held or worked. A plank, a treadmill walk.

> **Code says** `targetReps` is a *string* holding `"12-15"`, `"15"`, `"20s"` and
> `"20min"` — reps, seconds and minutes crammed into one field — while a logged
> Set's `reps` is a *number* that silently means seconds for a plank. A Movement
> should declare what it's measured in, and Targets and Sets should carry that
> unit honestly.

**Weight unit** — kilograms or pounds. A display preference of the Person, not a
property of the data. Load is stored one way and shown the way the Person reads.

> **Code says** `weightKg`, `targetWeightKg`, `bodyweightKg` — the unit is welded
> into the field name, so supporting pounds means a schema change.

---

## The person

**Person** — whoever is using the Tracker. Today there is exactly one, and their
particulars live in the *Coach's* `SKILL.md` (bodyweight, goals, split). The
per-joint booleans (`kneeCaution`/`kneePain`) that once welded the knee into the
schema are gone; only `kneeSensitive` survives, on the *Movement library* — a fact
about a movement, not about this person. Stating a Person's own constraint is still
unbuilt.

**Profile** — everything the Coach needs to know about the Person that isn't in
the Log: bodyweight, goals, weight unit, Limitations, Schedule. The Tracker
should own this and hand it to the Coach, so that using the app for someone else
never means editing the skill.

**Limitation** — a body part the Person must train around ("left knee"). A
property of the Person, not of the app — and still unmodelled. Someone with a bad
shoulder has nowhere to put it; caution currently travels as prose in `notes`.

**Pain** — the Person reporting that something hurt, and where. Reported against
a Result; feeds the Coach's decision to back off.

**Schedule** — which weekdays the Person trains, and which Session lands on each.
Not modelled: the Tracker is now positional (it opens to the first unfinished
Session, `days.ts`), so it no longer hardcodes weekdays — but nothing lets the
Person *declare* their week either.

---

## Moving documents around

**Import** — bringing a Plan from the Coach into the Tracker. Validated before it
is accepted; a Plan that doesn't match is rejected whole, and nothing changes.

**Export** — handing a Log from the Tracker back to the Coach. Allowed at any
time; a partial Week is valid and expected.
