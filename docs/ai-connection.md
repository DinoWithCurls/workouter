# The in-app AI connection — what it could actually buy

**Status: thinking document, 2026-07-20. Nothing here is decided or built.**

The app is currently the dumb logging half; the Claude skill is the brain, and JSON
is the contract between them, ferried by hand. Connecting a model directly to the
app changes what is *possible*, not just what is convenient. This is an attempt to
separate those two things honestly, and to work out what order to build in.

---

## 1. What it replaces (table stakes)

Plan generation in-app; the log read back without an export-paste round trip.

Real quality-of-life gain: it removes a zip upload, a copy, a paste, and an import
screen. But it is **the same product with less friction**. Worth having, not worth
architecting around, and easy to overvalue because it is the most *visible* change.

The interesting question is what becomes possible that a static plan cannot do at
all.

---

## 2. What only works with a live model

### 2.1 Mid-session swap — the highest-value item

The plan is frozen JSON. A machine is taken, and there is no help available: the
lifter improvises or skips. A live coach can substitute a movement on the spot,
knowing the gym profile, what has already been trained that day, and what the swap
does to the session's balance.

**This is the one that compounds**, because a swap is not just a rescue — it is the
lifter *telling the app what the gym has*. That is precisely the data the movement
library has never had a reliable source for, and it arrives as a by-product of
training rather than as an enumeration exercise or a photo expedition. It attacks
the structural problem behind `library-coverage-gap` rather than a symptom.

**Do not fold the time-pressure case into this one** — it looks identical and needs
the opposite answer. See §2.1b.

### 2.2 The library could grow itself

Extension of the above. When an unfamiliar machine is used, the model can draft the
pattern entry — name, muscle, cues, plausible implement — instead of it silently
never existing. Absence stops being the invisible failure mode.

**Caveat that matters:** diagrams are hand-authored SVG components in
`src/components/diagrams/`. A generated pattern has no diagram, so either the card
degrades gracefully, or diagrams stop being hand-drawn. This is a real design
decision, not a detail — the diagrams are one of the better parts of the app.

### 2.3 Load selection at the machine, not a week in advance

`targetWeightKg` is chosen days ahead from data that was already stale when the
plan was written. A live coach picks the load knowing how the previous set went
ninety seconds ago.

**But this is dangerous, and it cuts against a rule that was written deliberately.**
Progression currently damps noise on purpose: one bad session moves nothing, two
consecutive exposures move a load. That rule exists because acting on a single bad
session already produced a wrong diagnosis once. A model reacting set-by-set would
be *more* responsive and *less* correct — it would reintroduce exactly the
over-reaction the rule was designed to prevent.

If live load selection happens, the damping has to move with it, not be forgotten
because the model now "knows more".

### 2.4 Real-time order awareness

Week 1's rows looked like a regression; the real cause was curls performed first.
That was diagnosable only in hindsight and only because it was remembered.

`performedOrder` now records order after the fact. A live coach sees it *as it
happens* and can say "rows before curls" while the session can still be saved.
Prevention rather than post-mortem — and order is load-bearing enough to justify it.

### 2.5 Conversational debrief instead of a notes field

The design law is: never add a field, harvest what is already flowing. A notes box
goes unfilled. Answering "how did the leg press feel?" in one line costs nothing.

Same data, collected the way the person actually behaves rather than the way the
schema wishes they would.

**Signal-independent** — this happens at home, after training. See §4.

### 2.6 Constraints as conversation instead of schema

`kneeCaution` and `kneePain` were removed because a boolean named for one joint
cannot express a shoulder, a wrist, or a bad back. The replacement was going to be a
structured constraint model: a profile of stated problems, referenced per exercise.

**A live model may make that schema unnecessary.** "My shoulder is off today" is
richer than any enum, needs no UI, and needs no migration when the next body part
complains. The structured model would be built to serve a coach that cannot read
prose — and that constraint may be about to disappear.

This is a strong argument for **not** building the constraint schema yet.

**Loose end, noted 2026-07-21: `kneeSensitive` is now dead data.** It survives on
14 patterns in `movement-library.json` and on the `MovementPattern` type, and
`isKneeSensitive()` is exported from `src/data/movement-library.ts` — but nothing
reads it. It was the KNEE CAUTION chip's data source, and the chip was removed at
his request ("that whole day will be a fight for me"). What is left is a field that
still *looks* authoritative to anything reading the library: the skill, a future
in-app model, or the next person to open the file.

Deliberately not deleted, because it is the same decision as this section. It is
either the last survivor of the per-joint boolean model that 2.6 argues against, or
the seed of the movement half of a real constraint model — a stated problem has to
resolve against *something* about a movement, and "this one loads the knee" is that
something. **Decide it as part of 2.6, not before**, and whichever way it goes it is
a one-line change plus a library pass. The expansion of 2026-07-21 set it on the
three new single-leg movements to keep the data internally consistent in the
meantime; that was consistency, not endorsement.

### 2.7 Mid-week replanning

Missed Tuesday. Right now the week is a fixed artifact and the remaining days do not
know. A live coach reshuffles what is left.

### 2.8 Progress narration

The single fuel source is visible progress; when it stops being visible, adherence
stops. A coach that says "rows are up 15% in three weeks" at the right moment is not
a chatbot flourish — it is the retention mechanism, delivered at the point of doubt
rather than buried in a history screen.

### 2.9 The avoidance conversation — highest value, highest risk

Leg press and squats get silently deferred. The KNEE CAUTION chip was meant to help
and made it worse: it labelled a feared movement as dangerous, which is permission
to skip.

A live coach could notice three weeks of deferral and *ask*. A question is not a
warning label, and it might work where the badge actively backfired.

**But it could equally read as nagging**, and nagging an anxious lifter about the
exact thing they are anxious about is how people quit. This one needs the lifter's
own judgement before it is built, not a designer's guess. **Do not ship this
speculatively.**

### 2.1b The clock ran out — triage, not substitution

**Observed 2026-07-22.** He ran short of time on pull day, skipped
`chest_supported_row`, and did cable curls instead. Everything else in the day
happened; only the anchor was dropped.

This looks like §2.1 and is not. §2.1 is **equipment-driven and slot-local**: the
machine is taken, find another movement doing the same job. This is
**time-driven and day-global**: there are fifteen minutes left and the question is
which *remaining* work is worth the most, which cannot be answered one slot at a
time.

**The two need opposite answers, and that is the point.** A swap-oriented feature
asked "what instead of rows?" would have offered a pull alternate and felt helpful.
The correct coaching answer that day was almost certainly **not to substitute at
all** — it was *one* set of rows at working weight and skip the curls, because the
anchor carries the progression thread and the isolation does not. Built naively,
the mid-session-swap feature would have confidently reproduced the mistake.

**What it needs to know** is already in the plan and the day's log: which slots are
anchors, what has already been trained today, and how much of the session remains.
Nothing new is harvested from him — consistent with `lazy-user-design-law`.

**Most of this is Stage 0, not a live model.** If the plan JSON marked slot role
(anchor vs rotation) and carried a per-day drop order, the app could answer "I'm
short on time" offline, instantly, with no connection at the rack. The live model
adds judgement at the margin — *how* short, and whether the day's earlier work
changes the answer — but the 80% is a schema change, exactly as with alternates.

**Open, and worth deciding before building either:** whether slot role is surfaced
to him at all, or only consumed by the app. Telling him "this one is the anchor"
risks becoming another thing to read; not telling him means he keeps making the
call blind, as he did here.

### 2.10 Explicitly out of scope: camera form checks

Filming in a gym is slow and socially awkward — the same reason photographing
equipment was rejected. Ruled out, recorded here so it does not get proposed again.

---

## 3. What it does *not* fix

Worth being blunt, because "add AI" tends to absorb unrelated problems:

- **Diagrams** are hand-drawn and stay hand-drawn (§2.2).
- **Load basis ambiguity** — "20kg" while loading two 20kg plates is a *declaration*
  problem. A model guesses no better than a schema does.
- **Adherence.** Nothing here makes anyone train.
- **The log's structure.** History still needs to be queryable and comparable across
  months. Conversation is an input surface, not a storage format — the schema stays.

---

## 4. Connectivity is not a fork

**Settled 2026-07-29, his call.** This section used to present connectivity as an
architectural fork with four options to choose between. It is not one, and framing
it that way pushed work onto the AI side that belongs to the app.

The app already works offline, and that stays the app's job. If mobile data at the
gym turns out to be a problem, the answer is to make the *API-dependent* features
degrade — not to constrain what the AI side is allowed to be. There is nothing to
decide up front here.

What survives from the old table is one idea worth keeping on its own merits, not
as a hedge against signal: **pre-baked alternates in the plan.** If the plan carries
two or three ranked alternates per exercise — generated at plan time, when there is
a model and a keyboard and no time pressure — then "machine is taken" resolves
instantly, with no call to make. It captures most of §2.1's *rescue* value for the
cost of a plan-schema change.

What it does not capture is §2.1's *learning* value: a pre-baked alternate cannot
discover a machine nobody knew about. That needs a live model, or at minimum an
"I used something else" capture.

---

## 5. Ordering

**Step 0 is the plan creator, and it is not negotiable** (his call, 2026-07-29).
Replaces the copy-paste loop of §1. The plan gets generated **at home, before he
leaves** — he will not stand in the gym and ask for a plan, and says so explicitly
for at least the first several weeks. So the first thing built needs wifi, a
keyboard and no time pressure, which is the easiest possible target.

This also settles a question this doc used to leave open: **the app is not being
made agentic as step 0.** That is the direction, not the starting point. Agentic
behaviour gets added incrementally once the plan creator exists and is trusted.

**Clarified 2026-09-28, his ruling:** the plan creator itself **is** an agent, a model with
tools over the backend's store that plans the week
(`../../workouter-api/docs/agent-design.md`). What stays incremental is agentic behaviour
*inside the app*: live swaps, debriefs, the rest of §2.

After that, roughly in order of how much can go wrong:

**Pre-baked alternates.** Pure plan-schema change, no call at all. Solves the most
common real problem — "machine is taken" — and rides along with the plan creator.

**Post-session debrief.** At home, on wifi, no consequence if it is slow. The
cheapest place to learn what a conversational coach actually feels like.

**Live mid-session swap.** The first feature that genuinely wants signal at the
rack, and the first that needs the app's offline behaviour thought about (§4).

**Constraints as conversation** (§2.6), replacing the structured model that was
deliberately never built.

**Never, unless explicitly asked for — the avoidance conversation** (§2.9).

---

## 6. Open questions

- Does the live coach see the whole history, or a summary? Full history grows
  without bound; a summary means deciding what matters, which is itself a design.
- Where does the gym profile live once there is a live model? It is currently
  bundled config, and it should be runtime user data regardless — that finding
  stands independent of this document.
- What is the cost per session, and does that change what is worth asking?
- Does the model pick loads (§2.3), or does it keep proposing and the damping rules
  keep deciding? ~~Current recommendation: the rules keep deciding.~~ **Ruled
  2026-09-28: the agent picks loads, following the damping rules it is given; code only
  checks what it submits** (a real rung, one step at most, injury limits). Deciding loads
  in code is ruled out.
