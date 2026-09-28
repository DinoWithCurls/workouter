# Review queue

Open items only. Original numbering kept in brackets so older notes still map.
Closed items are listed at the bottom, one line each.

**Direction since 2026-09-28 (his ruling).** The planner is an agent with tools over the
backend's store: `AGENTS.md` (top), `docs/decisions.md` 2026-09-28,
`../workouter-api/docs/agent-design.md`. Everything below about prompt assembly, the one-shot
request, the context builder, pairs, or the 2026-08-30 running order is **retired record, not
open work**. The design documents it cites were removed 2026-09-28 and live in git history.
Still open and live: *Open 2026-09-15* items 1-3 (app data loss, fixed with the app's design
update), 5 and 11, and *Ready to do*.

## RETIRED 2026-09-28 — the milestone 1 running order (a one-shot prompt; the planner is now an agent)

Two design docs written and reviewed with a second party, who agreed and accepted.
Both live in `../workouter-api/docs/`:

- **`prompt-composition.md`** — what actually goes on the wire, measured. The finding:
  four of six prompt blocks have a transform, two do not. `rules` (raw `SKILL.md`,
  2,471 tok) and `person` (raw `user-profile.json`, 2,039 tok) have never had the
  question `ProjectLibrary` was built to answer asked of them. **~64% of every request
  is static content** — `openIssues` + history are the only dynamic parts (~2,925 tok
  of ~8,146).
- **`generation-architecture-review.md`** — response to a proposed Postgres-as-memory
  architecture. Accepted by both sides.

**The ruling that came out of it:** Postgres does not reduce the model-facing prompt.
The model is stateless whichever way the prompt was assembled, so the win is the
**context builder**, not the store — and that can be written against `internal/load`'s
existing structs with no infrastructure. Postgres is for durability (Route B, already
closed) and for **resolved pain state**, which is the strongest argument for it and is
not about tokens at all.

**Agreed order:**

1. **Build the validator** — structural invariants first. Calibrate against real week 4
   (known-good: if it fails a rule, the rule is wrong), the 08-11 candidate, and week 6.
2. **Make one real API call with the request that exists today.** Cheapest information
   in the project: success gives a candidate week to run through the validator, and
   failure on rate limit *still* returns the real token count, retiring every bytes/4
   estimate in both docs. No DB, no context builder, no schema.
3. **Context builder against the existing structs** — day-relevant movements, ladders
   for implements in play, history for those movements. Re-measure.
4. **Then Postgres**, for durability and pain state. Absorb the lineage map and the
   `gym-profile` movements-map merge *at migration*, not after.
5. **Keep week-at-once generation.** Day-by-day stays an escape hatch. The frontend
   objection is weak (the API can assemble six calls into one week); the week-coherence
   objection is the real one.

**Step 2 is DONE, 2026-08-31.** The blocker found 08-30 stands and is permanent:
`api.groq.com` is unreachable from both of Claude's shells — cloud container and local
device VM are each on an egress allowlist that excludes it. The call was run by him on
the Mac, through `cmd/server`. It was **rejected, and the rejection is the result**:
HTTP 413, `Limit 8000, Requested 9592`.

Everything measured from it is in `docs/decisions.md`, entry *2026-08-31 — The first
real call*. The three that change design:

- The trimmed week-7 request is **9,591 prompt tokens**, not 8,146. bytes/4 runs **18%
  optimistic** (ratio 1.177) — scale every estimate in both design docs by it.
  *(Retired 2026-09-07: do not scale anything by 1.177. `internal/tokens` counts
  o200k_base exactly — local and Groq differ by a constant 71, so the chat template is a
  fixed cost, not a rate, and a ratio was always the wrong shape of correction.)*
- Admission is checked on **prompt + `max_completion_tokens`**, before the model runs.
  Proven by sweep: maxTokens 500 → 3000 moved `Requested` by exactly 2,500.
- Free tier is 30 RPM / **8,000 TPM** / 1,000 RPD / **200,000 TPD**. The daily budget
  was never the constraint. The per-request gate is the only wall.

**Still not answered by this: the model has never produced a week.** Milestone 1 is
untouched. Step 2 bought the numbers, not the verdict.

**Also settled:** retrieve data, send rules **whole**. Rules 3 (two-exposure gate) and
4 (pain override) are cross-cutting, so selectively retrieving rules makes the failure
mode "the rule that would have caught this wasn't in the prompt" — non-deterministic
and invisible in a passing validator run. `## Progression` stays untouched until the
target model's confidence is measured rather than assumed.

**Rulings still owed:**

- **How are the pain override and the two-exposure gate represented to the validator?**
  Neither is mechanically checkable from a plan alone. Pain arrives as `difficulty` +
  free text and needs resolving once at ingest and storing. Needs the clearing rule too,
  or one ankle comment parks a load forever.
- **On a load the ladder rejects: snap, or reject and retry?** If snap, in which
  direction — snapping toward the last logged load is probably right, but it is a
  decision, not a default.
- **Does the movement library go into Postgres?** Route A bundles it into the app and
  build-gates it. Putting it in the DB is a second authoritative copy — the drift
  `sync-skill-data` exists to prevent. Amend Route A explicitly, or keep it out.
- **Is `$0` forever, or `$0` until milestone 1 answers?** Those are different projects.
  Restated 2026-08-31 with the goal made explicit: **the free path, with no
  hindrances**, is a stated goal alongside learning agent architecture, scalability,
  and app compatibility. So this ruling is now *how* to stay free, not *whether* to.
  The 200k TPD headroom says it is affordable; the 8,000-per-request gate says it has
  to be spent in small calls.
- **Week-at-once, or day-by-day?** Step 5 keeps week-at-once on the coherence argument
  and that stands. But a single day fits the 8,000 gate and a week does not, so
  **day-by-day is the cheapest route to the milestone 1 verdict** even if week-at-once
  is the destination. Open question is whether that is a first experiment or a change
  of shape. What makes it viable: every week-level rule (rotation, the 2-3 new
  movement cap, two exposures per muscle, heavy/light pairing) is a **counter**, not a
  judgment — computable by the server and handed over as a fact.
- **Does `API-RULES.md` exist as a second document?** `SKILL.md` is written as a
  file-access protocol and shipped verbatim to a consumer with no files; ~590 tokens of
  it are addressed to a reader that can open things. A separate rendered copy for the
  API — rules whole, scaffolding gone, plus the tool contract — is proposed and
  unbuilt. `SKILL.md` itself is not to be edited.

**Caching: the 08-30 ruling is half wrong, corrected 2026-08-31.** Groq documents
automatic prefix caching on `gpt-oss-120b` — no code change, 2h TTL, 50% discount, and
**cached tokens do not count towards rate limits**. The ruling is still right for the
*weekly* path: a once-a-week job has a cold cache every time. It is wrong for the
**multi-turn** path, which is exactly what caching is for — turn N+1 shares its whole
prefix with turn N and lands seconds later. This retires the "multi-turn retrieval is
too expensive" objection.

Two consequences that are now design constraints, not preferences:

- **Prompt block order is load-bearing.** A cache hit is a prefix match, so stable
  content goes first and volatile last, and nothing dated or per-week may appear early.
  The current order (rules, person, library, ladders, history, task) is already right
  and must stay that way deliberately.
- **`usage.cached_tokens` on the second call of a run is the measurement** that decides
  whether any of this holds. Unmeasured.

**Still unverified:** whether gpt-oss-120b on Groq supports strict JSON-schema
structured output; whether it supports **tool calling** at all; whether the *admission*
check counts cached tokens or full ones (docs say cached are subtracted after
processing, which suggests admission uses the full count).

**Measured 2026-08-31 (real, from Groq):** 9,591 prompt tokens trimmed. The bytes/4
figures below are superseded but kept because the *ratios* between blocks still hold.
*(2026-09-07: the ratios were the only salvageable part and they are now moot — every
block is counted exactly by `internal/tokens`. Read this table for history, never for a
number.)*

**Measured 2026-08-30, reproducing the 08-27 table exactly:** 8,146 trimmed / 16,749
raw. Adding `week-6-plan.json` changed nothing — `digest.Build` guards skipped-exposure
records behind `hasLog`, so a planned-but-unlogged week contributes nothing, by design.
Also confirmed: the digest *does* carry prescribed-and-skipped (`w5d4 not done (asked
20kg)`), so that is not a gap the checker needs to cover.

**Possible projection bug:** `ProjectLibrary` drops `romVariants` and
`defaultRomVariant` (599 bytes). The Log schema carries `romVariant`, so the generator
currently cannot prescribe a variant it will later be told about. Probably not a
decision — worth one.

---

## Open 2026-09-01 — carried out of a Cowork session, not yet built

Two rulings landed in `docs/decisions.md` today (DB authoritative + additive-only;
station not in the schema; and the load-drop taxonomy). These are the parts that were
argued but not settled, and they are owed before the schema is written.

**The running order now lives in `../workouter-api/docs/milestone-1-plan.md`**, and
`../AGENTS.md` at the workout-folder root is the entry point for a session opened cold.
Everything below is also listed there as OPEN.

- **`clearsWhen` on the live pain entry still requires the load to come back at the
  same or higher weight.** Under the load-drop taxonomy that condition can never fire
  after a station switch or a consolidation, which parks the load — the exact ratchet
  `openIssuesNote` exists to prevent. Owed: edit `skill-v2/references/user-profile.json`
  so `knee-and-achilles-2026-08` clears on **pain-free at reps-in-range, or his say-so**.
  Not done — it is his data and the edit was not authorised.

- **Rep targets do not follow the load's intent, and this is a rules bug, not a logging
  one.** Week 5 day 3 prescribed `12-15` on a `leg_press` loaded to be heavy; the
  working range for that load is nearer `8-10`. He stayed inside the prescribed range
  and his legs hurt afterwards, so nothing in the log reads as a failure. Whatever
  `RULES_OF_CREATION` says about progression has to pair the rep target with the load's
  intent, or the plan can be wrong while every number looks right.

- **Does the app ever write `completed: false`?** The log schema carries the field.
  Unverified whether any UI path sets it. If the answer is no, "could not complete" is a
  UI gap and cheap; if the field is written but never surfaced, it is a display gap.
  Check before designing anything around it.

- **Silent-drop evidence per implement — deliberately not built.** Repeated unexplained
  drops on one implement would be the only signal that its rung spacing is too wide, but
  n is far too small at seven weeks. Record the events, act on nothing. Note for later:
  refining a ladder means *inserting* a rung between two existing ones, which stays
  inside the additive-only rule.

- **Reducing what the app bundles.** Opened by the DB-authoritative ruling, deliberately
  deferred until the DB is real.

**Still true and unchanged: the model has never written a week.** Everything above is
design. The next real step is the schema plus the day-scoped request that clears the
8,000 gate, and the call itself is now runnable from Claude Code on the Mac — the
egress blocker was an artefact of Claude's sandboxes, not of the network.

---

## Open 2026-09-04 — owed by the app, surfaced by the migration

Both of these were found by seeding the database from weeks 1-6, and both are the app's
to fix, not the API's.

**1. Two outcome channels that disagree.** `completed: false` and
`difficulty: "couldn't complete"` both exist, and two of the six rows carrying the latter
also say `completed: true`. Settled in `docs/decisions.md` 2026-09-04: the store keeps
both as found. **Open: which one the UI should write.** The ingest classifier reads the
note to tell a pain override from a consolidation, and an outcome field that means two
things is the input to that. Pick one and retire the other, or state the rule for which
wins.

**2. 107 of 122 logged rows do not say what their number means.** *(Corrected 2026-09-07: "62 of 74" was measured on weeks 1-3 and never re-measured. `dbseed` prints the live figure now.)* No `implement`, so the
rung check cannot run on them. `generation-design.md` §12 has the fix — `buildLogJson`
resolves the fallback the Hero card already computes at `hero-card.tsx:68` — and it is
now blocking rather than nice-to-have: `ladder_state` is keyed on movement × implement ×
rung, and rows without an implement cannot enter it. `dbseed` prints the percentage on
every run, so this number is now watchable rather than remembered.

Day-level `notes` (§12) remains the third item and is unchanged in priority: the
load-drop classifier keys on the note, and weeks 1-6 have none, so every drop in the
migrated history classifies as "nothing said".

## CLOSED 2026-09-06 — from Phase 0, owed to the design doc

**All three items are closed as of 2026-09-07.** Items 1 and 2 were answered by
measurement; item 3 is answered by deletion — `internal/validate` supersedes
`cmd/probe0`'s `checkDay`, which is item 10 of *Open 2026-09-07*. Kept as the record of
what was asked, not as work outstanding.

**1. ~~`SKILL.md` meters 2,468 prompt tokens, not 2,893.~~ CLOSED: it is 2,385, and
neither figure this item asked us to choose between was right.** Measured 2026-09-07 with
`internal/tokens` (o200k_base), calibrated against the live endpoint. Both 2,893 and
2,468 were artefacts of estimating or of reading chat-template overhead as file content.
The original text follows.

**1. `SKILL.md` meters 2,468 prompt tokens, not 2,893.** Probe 2 sent the whole
9,884-byte file and Groq charged 2,468 — and `prompt_tokens` *includes* chat-template
overhead, so the file itself is below that. The 2,893 figure in `generation-design.md`
is marked as measured on 08-31 and explicitly not to be re-derived, so it has not been
overwritten. But a ~425-token gap in the direction of more headroom is not a rounding
difference. Either 08-31 measured a different `SKILL.md` or it measured wrong. **Owed:
reconcile the two before §5's rules ceiling is trusted, and say which measurement
stands.** Every block in the ledger sits downstream of this.

**2. The reserve is over-provisioned, and cannot yet be re-cut.** §5 budgets 2,000 for
agent 1's reserve and marks it unmeasured. Phase 0 measured ~100 at medium effort, which
would free ~1,300 tokens — but off a 140-token toy prompt. Reasoning scales with task
difficulty and agent 1's real prompt is ~4,900. **Owed: re-measure once agent 1's prompt
actually exists (Phase 3), then rewrite the ledger.** Cutting the reserve to the
measured floor now would be reading a floor as a ceiling.

**3. `checkDay` does not verify the 2.5-kg multiple.** `cmd/probe0`'s validator checks
the enum, a non-nil load and a hyphen in the reps string. It never checks that the load
sits on a rung. The probe returned 57.5, 60.0 and 32.5 and reported `conforms: true`
without ever having looked. Cosmetic while `checkDay` is only a probe's sanity check;
it stops being cosmetic if any of it is lifted into the Phase 6 validator, where the
rung check is the whole point.

## Open 2026-09-07 — from the store cut and Phase 2

**1. The constraints screen. He cannot see what is holding his loads.** This is the
oldest live defect in the project and it is a product one, not a data one. In July a
`retiredIssues` entry — `knee-sensitivity-standing`, undated, no week, no clearing
condition — parked three movements indefinitely, and he found out by opening
`user-profile.json`. The data model was fixed on 2026-08-27: every `openIssues` entry now
requires a `clearsWhen`, and both live entries have one. Nothing surfaces them. Right now
two issues are holding loads — knee/achilles and the front-shoulder recurrence — each
with a written exit condition, and the app shows neither. Every field a screen would need
already exists: `text`, `reported`, `week`, `handling`, `clearsWhen`. **He should not have
to read JSON to know why his leg day is light.** Small screen, high value, and it is the
thing that actually failed him.

**2. `classify.Site` returns the first body part mentioned, which is not the injured one.**
Week 3 `leg_press`, note *"Did hip ones first, this one started hurting around the knees"*
→ site `hip`. The pain is in the knees; "hip" is the name of the machine he did before it.
This is the same false-positive shape that made "the two chest press types" read as chest
pain. It is currently harmless — `pain_site` is a hint on a flag and nothing consumes it —
but **it must be fixed or dropped before anything reads it as authoritative**, and `issues`
(§9) is exactly the thing that would. The honest options are to take the body part nearest
the pain word rather than the first in the string, or to store no site at all and let the
note speak.

**3. The pain flags have not been reconciled against `openIssues`.** Ingest flags six
notes across weeks 1-5. Two correspond to live entries (week 5 `incline_chest_press` →
front-shoulder recurrence; week 5 `leg_press` → knee-and-achilles). The other four —
`lateral_raise` w2, `leg_press` w3, `lying_triceps_extension` w4,
`overhead_triceps_extension` w3 — have no entry. Some are historical and correctly closed;
`lying_triceps_extension` w4 ("Wrists started hurting") is the movement that was later
removed from the plan for wrist reasons, so it may deserve a retired entry with a date.
**His call, on his data. Nothing should write to that file automatically.**

**4. `basisShort` belongs in the data, not in a string function.** The ladders block
sends the first two sentences of each implement's `basis`, chopped by
`prompt.shortBasis`. It works and it is mechanical, but it is prose surgery on his gym
profile performed at render time, and the day someone writes a `basis` justification-first
it silently sends the wrong clause. The honest shape is a short definition authored where
the data lives. It is not free: `implements` is append-only, so a backfill is a migration
plus a re-seed. Worth doing when something else touches that table, not before.

**5. `agent 2`'s half of the ledger has never been measured.** §5 still carries 1,231 /
~550 / ~2,000 for the decided week, the note discipline and the agent 2 prompt, and all
three are `bytes/4 × 1.177` — the ratio retired today. They are not wrong in a way that
blocks anything, because agent 2 does not exist. They are wrong in the way every other
figure was wrong this morning, and they should be re-measured with `internal/tokens` the
day agent 2 is built rather than carried forward as though they had been.

**6. ~~Medium-effort reasoning is unbounded and cannot be measured yet.~~ CLOSED
2026-09-07 by verdict, not by number: there is no room for it.** At the post-Phase-4
prompt of 5,318 tokens the gate leaves 2,608 for the entire completion, and `medium`
spent **2,618 thinking and emitted nothing**. It is unusable on the free tier at any
setting of the reserve. Worse, `low` is not a bound either — four calls at the same
prompt spent 103, 936, 1,852 and 2,020 tokens reasoning. See the 09-07 entry
*"`reasoning_effort: low` is not a bound"* in `docs/decisions.md`. The original text
follows.

**6. Medium-effort reasoning is unbounded and cannot be measured yet.** At agent 1's real
prompt, `reasoning_effort: medium` spent 1,439 tokens thinking and never finished. The
number is a floor. Measuring the real one needs a prompt small enough to leave room for
the answer, so it is the first thing to run after `RULES_OF_CREATION.md` lands — and it
decides whether medium is usable at all.

**7. The `weeks`-derived task block is agent 1's, and the skeleton is not in it.**
`prompt.Task` now asks for decisions without prose, which is §4's split. But §6's
skeleton — six days, slot count, slot intent and its rep band, ordering — is still
absent, and the first real run wrote six identical weekdays and no Saturday because of
it. The block is budgeted 500 and costs 68; the room is there. It is Phase 5 work and it
is named here so it is not discovered again.

**8. The rung check is the weakest honest form of itself, and the app can sharpen it.**
`validate.rungOK` accepts a load that lands on **any** implement the movement can be
loaded with, because 107 of 122 logged rows do not say which one is meant. It already
takes the `e.Implement` branch when the field is present — so the day `buildLogJson`
exports the effective implement, the check gets strictly sharper with no code change.
This is the same open item as *2026-09-04 #2*, now with a second consumer waiting on it.

**9. Two real defects the validator deliberately does not catch, and both are the
skeleton's job.** The generated week put five exercises on Saturday against a budget of
eight, and `sessionBudget` is warn-on-over only — a threshold tight enough to catch it
would have failed four real weeks. And `seated_calf_raise` was prescribed with an open
achilles issue, unflagged, because rule 4 is checked against `observedOn` and nothing
wider. Widening it means writing a list of movements someone decided are dangerous for
him, which is the `kneeSensitive` boolean deleted on 2026-08-06. **Neither should be
fixed in the validator.** Both are §6 items: slot count and candidate filtering are code's
job before the model sees them.

**10. `cmd/probe0`'s `checkDay` is now superseded and should be deleted or rewritten.**
It hardcodes a five-value patternId enum, never checks the rung, and duplicates
`internal/validate` badly. Item 3 of *Open 2026-09-06* — "`checkDay` never checks the
2.5-kg multiple" — is answered by deletion rather than by fixing it.

**11. A documents cleanup is planned across both repos, and it is his, not a session's.**
Stated 2026-09-07 after the Phase 3 commits landed. The intent: add the graphify skill,
then prune every document that is stale, useless, or contrary to where the project
actually is. Both trees are in scope — `workouter/docs/`, `workouter-api/docs/`, the
loose `pr-body*.md` / `pr-message.md` at the root of the workout folder, and
`skill-v1-archive/`. Candidates a session should *propose* and never delete on its own:
`prompt-composition.md`, `generation-architecture-review.md`, `context-management.md`
and `milestone-1-plan.md` are all marked superseded and kept only as the record of the
argument; `generation-design.md` §2 is superseded in place and §5 has been rewritten;
`decisions.md` is 91 KB and its pre-09-01 half describes a schema that no longer exists.
**Nothing here is deleted until he says so, and `decisions.md` entries are never deleted
at all** — they are the record of arguments already settled, and re-arguing them is the
failure mode this file exists to prevent. Until the cleanup happens, treat a superseded
document as read-for-why-never-for-what, exactly as AGENTS.md says.


**12. ~~Which document is authoritative when a rule changes?~~ RULED 2026-09-07, by
writing Phase 4.** Two independent documents for two readers, allowed to diverge, with
`SKILL.md` authoritative for the judgment and `RULES_OF_CREATION.md` authoritative for
what agent 1 is told. Re-derivation by hand was never available: three of `SKILL.md`'s
sections have no legal image in the other document. What is owed instead is that a change
to `## Progression` is either carried across or recorded as one of three named divergence
shapes — see the 09-07 entry *"Item 12 ruled"* in `docs/decisions.md`, which is the
register. The original text follows.

**12. Which document is authoritative when a rule changes — `SKILL.md` or
`RULES_OF_CREATION.md`?** Unruled, and it will cost an argument the first time a rule
moves. AGENTS.md called `RULES_OF_CREATION.md` "a separate rendered copy for the API",
but nothing renders it: it is hand-written, for a reader with no filesystem, no tools and
no follow-up question, and it is written fresh rather than compressed from `SKILL.md`
(the two need different structures — `## Read before generating` has no counterpart at
all). So the wording has been corrected, and the underlying choice is his: either
`SKILL.md` stays the source of truth and `RULES_OF_CREATION.md` is re-derived by hand
whenever a rule changes, or they are two independent documents for two readers that
happen to share ancestry and are allowed to drift. Both are defensible. **Not knowing
which is the expensive state**, because the first divergence will look like a bug in
whichever one is read second. Decide when Phase 4 is written, not before — writing it is
what will show how much the two actually share.


**13. `performedOrder` is parsed and then stored nowhere, so rule 5 cannot be given to
agent 1.** `model.LogExercise` reads it; no migration, no digest column and no line of the
history block carries it. `SKILL.md` rule 5 — *"check `performedOrder` before calling
anything a regression"* — was therefore left out of `RULES_OF_CREATION.md` rather than
reworded, because a rule whose evidence is absent from the prompt is one the reader cannot
follow. The fix is small and it is a store change: carry the order onto the digest row, or
a per-week "moved later than last time" bit, and restore the rule. Until then agent 1 can
call a fourth-in-the-day lift a regression and nothing says otherwise. **This is the one
piece of judgment the rewrite lost rather than relocated.**

**14. ~~The unit of a generation request should probably be the day, not the week.~~ RULED 2026-09-15: the pair.** Measured with real calls: the whole week finished 0 of 3, pairs (push 1+4, pull 2+5, legs 3+6) 6 of 6, single days 6 of 6 at twice the tokens of pairs. Built as `prompt.Context.Pairs` and `cmd/generate`; see the 2026-09-15 entries in `docs/decisions.md`. The original text follows.

**14. The unit of a generation request should probably be the day, not the week.**
Measured 2026-09-07: the prompt is 5,318, the gate leaves 2,608 for the completion, a
decided week is ~1,192 tokens minified, and `reasoning_effort: low` has been observed
spending 2,020 of the 2,608 before writing anything. Every run so far has ended on
`length`. Phase 5 is already written as "generate a day, then a week"; this is the
argument for the day being the shipped unit rather than the rehearsal — ~200 tokens of
output and a smaller thing to reason about, against a prompt that is assembled once.
Deferred to Phase 5 rather than decided here, because it changes what agent 1 *is*.

**15. ~~`prompt.Agent1Reserve` is still 2,000 and it is now known not to be a bound.~~ CLOSED 2026-09-15 by item 14:** a pair request leaves 3,600-4,000 tokens for the completion, and the most a pair has used is under 1,600. The original text follows.

**15. `prompt.Agent1Reserve` is still 2,000 and it is now known not to be a bound.**
It was left at 2,000 deliberately — cutting it makes the request smaller and the
truncation worse, and raising it is illegal against the gate. The honest fix is item 14,
not a different constant. Named here so the next reader does not spend a session
re-measuring a number that cannot be provisioned.

**16. ~~The 2026-09-02 tools ruling was decided on arithmetic that does not hold~~ RECORDED 2026-09-15:** *send everything, ask once* ended with item 14, for exactly the reason given here — the gate is per request — and the pairs entry in `docs/decisions.md` says so. Not a decision to add tools. The original text follows.

**16. The 2026-09-02 tools ruling was decided on arithmetic that does not hold, and
item 14 is that ruling being reversed without saying so.** Raised in a Cowork session
2026-09-07, unrecorded until now. The ruling was: no model-facing tools in milestone 1,
because a tool round trip pays a second full admission and the retrievable content is
tiny (library 1,221, all nine ladders 497). Both halves are true. The conclusion is not,
because **the gate is per request, not per conversation.** Send-whole was one request of
8,561 against an 8,000 limit — *illegal*. Three round trips of roughly 3,000 / 4,500 /
6,000 are each *legal*. Tools cost more tokens per day and fewer generations against the
200,000 TPD cap; they do not hit the wall the single-request design spent two sessions
climbing over.

That matters now because **item 14 is the same move.** Six day-requests instead of one
week-request is "spend more total tokens to keep each request inside the gate", which is
what a tool round trip is. If the day becomes the unit, *send everything, ask once* has
ended — and it will have ended because the completion budget forced it, not because
anyone reopened 09-02. **Owed: one `decisions.md` entry recording that, whichever way
item 14 goes.** A ruling that quietly stops being true is worse than one that is
reversed, because the next session reads it as still standing. Not a request to add
tools; ask-for-less-per-request may well be the better shape. It is a request to stop
citing an argument that has been overtaken.

**17. Nothing yet answers whether a generated week is *good*, and the milestone is a
question about good.** `internal/validate` answers *legal* — the design says so in as
many words, and a green validator is not a verdict. Sketched in a Cowork session
2026-09-07; nothing is built. The apparatus, in rising cost:

- **Hold-one-out against the real weeks.** Seed the store as of week N-1, generate week
  N, compare against the week he actually trained. Weeks 3-6 give four trials; weeks 1
  and 2 are unusable as benchmarks because they fail validation *as real weeks* (six
  retired patternIds, four loads this gym does not own).
- **N samples per week, scored by the validator.** One generation is an anecdote. What
  this is hunting is already written above: the one run in ten that quietly prescribes a
  load on a movement with no history. The output is an error rate per check, which is
  what makes a rule in `RULES_OF_CREATION.md` measurable instead of arguable.
- **A small adversarial set, built from `weeks` jsonb because it is cheap to synthesise:**
  a week where every movement is new; the week straight after a pain report; a week where
  an issue's `clearsWhen` has just fired; a movement with exactly one exposure; the two
  rows where the outcome channels disagree; a week with no notes at all. Each targets an
  assumption the rules make silently.
- **Blind head-to-head on quality.** The skill's week and the API's week for the same N,
  unlabelled, judged by him and separately by a stronger model against a rubric. Blind is
  not optional — he wrote the history and will recognise it.

**The hard ceiling on all of it: 200,000 TPD.** At ~7,400 per legal week-request that is
about 25 generations a day, and fewer once the day is the unit — RPD is not the wall, TPD
is. So N=10 across four weeks is a two-day experiment and the adversarial set must be
chosen rather than swept.

**And be careful what "better than the skill" claims.** The skill runs on Claude with
recourse and him in the loop; two of those three are structural and are not being beaten
in milestone 1. Where the API can genuinely win is mechanical: it cannot forget to check
a rung, it can be sampled ten times with the best kept, and it reads numbers from the
store rather than remembering them. Those are the edges that hold at week 50.


## Open 2026-09-15 — from the code review, not yet fixed

Fixed the same day and recorded in `docs/decisions.md`: the validator's three holes and its
null-load false positive, the task's copyable example, the implement missing from history,
the whole week as the unit, and the return rule. What follows was found and **not** fixed.

**1. App: re-importing a week can delete sets already logged, while the import screen says
they are kept.** `importPlan` keeps a logged exercise only if the same movement is still on
the same day, discards the `dropped` count `remapDraftToPlan` returns, and overwrites the
stored draft (`src/store/store.tsx:185`); `src/screens/import.tsx:341` says "anything you
logged against it is kept". Reproduced with the app's own code: three sets, a rating and a
note, gone.

**2. App: an exercise note is saved only when its field loses focus.** Locking the phone does
not take focus away — React Native's Android text input fires blur from the view's own focus
listener only — so a note typed before the app is killed in the background is lost. Sets are
not affected. `src/components/hero-card.tsx:123`.

**3. App: a weight the rack does not have can still be logged.** The prefill is the plan's
number, unsnapped: plan 7.5 on a dumbbell, switch to the pin-stack pill, and LOG SET records
7.5 on a pin stack while the ladder highlights 5. And `snapToRung` rounds ties down "because
lighter is never dangerous", which on the inverted `assist_stack` is the harder direction.

**4. CLOSED 2026-09-16.** Wider than this item said and no longer dormant: all four load
comparisons ran backwards on the assist stack, not just rule 4's ceiling, and `light` would
have demanded LESS assistance under a pain issue — the movement getting harder.
`validate.effective` converts a number into the load it represents (bodyweight minus the
pin) once, so no check branches on it. Tested rather than calibrated: he has never logged
one of the three movements on that stack. *(original text below)*

**4. Validator: rule 4's ceiling runs backwards on the assist stack.** Assist 30 → 35 (easier)
is flagged and 30 → 20 (harder) passes. Dormant while no open issue is on an assisted
movement.

**5. The history legend misdescribes `dropped`.** It says "fell within the week"; ingest
compares against the previous exposure across weeks, and 5 of the 8 current rows are drops
across a week boundary.

**6. CLOSED 2026-09-16.** `dbseed` diffs the files against the store before inserting and
refuses, naming the fields that differ. Reported, never repaired — repairing means an
UPDATE on an append-only table. Verified by breaking it. *(original text below)*

**6. A change to the gym profile never reaches the store, silently.** `implements` and
`movements` are append-only and `dbseed` inserts with `ON CONFLICT DO NOTHING`, so a new rung
or a movement gaining an implement is skipped without a word — and "INSERT a rung between two
existing ones" cannot work while rungs are an array in one row. The files' real source is the
app's `src/data/*.json`. Cheapest fix: `dbseed` diffs file against store and fails.

**7. CLOSED 2026-09-16.** `cmd/server`, `cmd/measure`, `cmd/probe0` and `scripts/run.py`
deleted, along with `prompt.Build`, `digest.Text` and `load.SkillRules`. The hazard was
sharper than this item said: `/v1/generate` was a live endpoint wired to the retired
builder, so a Generate Plan button pointed at it would have shipped a week with no budget,
no validator, no constraints and no holds. The endpoint gets rebuilt on `prompt.Context`
when the button is. *(original text below)*

**7. Two prompt builders.** `cmd/server`, `cmd/measure` and `scripts/run.py` still assemble the
retired request (SKILL.md, the raw profile, no budget, no validator), and `/v1/prompt` quotes
71 where admission is 74. Delete them together with `prompt.Build`, `digest.Text` and
`load.SkillRules`; the Generate Plan endpoint should be built on `prompt.Context`.

**8. CLOSED 2026-09-16.** `127.0.0.1:5433:5432`. *(original text below)*

**8. Postgres listens on every interface while OrbStack runs,** and the macOS firewall lets
OrbStack through. One line in `docker-compose.yml`: `"127.0.0.1:5433:5432"`.

**9. CLOSED 2026-09-16.** Joint-load labels on 40 of 72 movements, constraints resolved to
movement ids server-side, three levels ruled by him (`light` default, `block` only on his
word), and the checks to enforce them. Week 7's generated plan went from 0 errors to 28
under them. *(original text below)*

**9. The API model prescribes what an open issue's handling names.** Every week generated on
2026-09-15 put knee- or ankle-loading work the knee-and-achilles handling names as aggravating
into leg day — goblet squats, hack squats, lunges, step-ups, loaded calf raises — six or seven
exercises a week; nothing checks it. See
the return-rule entry in `docs/decisions.md` — the checkable version needs joint-load facts on
movements, and that is his call.

**10. `weeks` cannot hold a generated plan and a real one for the same week** —
`PRIMARY KEY (week, kind)`. Item 17's hold-one-out comparison needs both, so generated weeks
stay in `runs/` until the key changes.

**11. `SKILL.md` does not yet carry the return rule.** His edit. The paragraph, written for
that reader, goes after *"An override clears on a clean exposure"* (`SKILL.md` ~line 88):

> **What was taken out for pain comes back.** An exercise swapped out or dropped because of pain
> never gets that clean exposure unless it is prescribed again, so bring it back. It is due back
> once no open issue covers that body part — straight away if the issue has cleared, and after
> two weeks away if the pain was never written up as an issue. Bring it back one rung below the
> last load he lifted without pain (the lightest rung if the logs show none), at most one
> returning exercise per session, never first, and say in its `notes` that it is a return and to
> stop if it hurts. That session is its clean exposure: if it goes without pain, the override is
> spent. Pain again and it is out again, and the two weeks start over.

**12. Screens owed, asked for 2026-09-15:** the constraints screen (what is holding his loads,
and what is out for pain and when it is due back), adding or swapping an exercise during a
session (shape ruled 2026-08-06), and a Generate Plan button. **Ruled the same day: the UI
design language is planned and updated before any other app work — after the API is made
solid —** then the data-loss bugs (items 1 and 2). **The API path is ruled too:** Android
emulator against the local API, then the backend on AWS EC2, then the emulator against EC2,
then the phone. The SDK is set up; he will re-add the emulator.

## Ready to do — no build needed, pure JS on the dev client

- **[BE] A checker for a candidate week — UNBUILT, and it is the gap under milestone 1.**
  Raised 2026-08-27. The verdict on a generated week is currently *him reading it*, which
  is how `week-4-plan-CANDIDATE.json` was judged on 2026-08-11. That does not survive what
  milestone 1 actually needs: N samples from a small model, where the failure worth
  catching is the one run in ten that quietly prescribes a load on a movement with no
  history. Mechanical and model-agnostic — schema-valid, every `patternId` in the library,
  every load on a rung of an implement that movement has, no load invented where there is
  no history, live pain overrides honored, the split and session budget respected. It can
  be calibrated today against the real week 4 and the 08-11 candidate, and it works on any
  candidate whatever produced it. **Nothing about the model question is answerable without
  a bar to answer it against.**

- **More component tests.** The harness reaches any component (`test-utils.tsx`), and
  `hero-card`, `rung-ladder` and the sheet's mounting rule use it. Untested still:
  `dialog`, `day-selector`, `receipt`, `pill`, `error-boundary`. Not urgent — worth
  doing as each is next touched rather than as a sweep.

- **Four FE items falling out of the schema design, 2026-08-11** (`docs/decisions.md`,
  *"workouter-api: language, transport…"*). All small, all pure JS, all independent:
  - **Day-level notes input.** `LogDay` gains `notes` — his channel to say what happened,
    the counterpart to `coachNotes`. Kills the need to hang a note on an exercise he never
    did. Week-level `generalNotes` goes when this lands.
  - **Export the *effective* implement, not just the override.** `buildLogJson` writes
    `implement` only when a pill was tapped, so 107 of 122 logged rows say nothing about what
    their number means. The Hero card already computes the resolved value for display
    (`hero-card.tsx:68`) — resolve the same fallback at export. Same for `romVariant`.
  - **Empty-state copy is wrong.** Says *"Log at least one set before exporting"*, but a
    note-only week exports fine — the gate is `loggedExercises === 0` over `hasAnyData`.
  - **`bodyweightKg` has no input at all** — and neither did `generalNotes`. `setWeekMeta`
    is declared and implemented in the store with **zero callers**. His call whether to
    build the input (cheapest: one number on the export screen) or drop the skill's
    weight-trend rule, which has never had data.

- **Unmemoised week walks.** `this-week.tsx` calls `buildLogJson` and
  `findMissingDifficulty` in the render body; both walk the whole week on every stepper
  tap. Two `useMemo`s — but check whether React Compiler already covers it before
  touching anything. Fell out of the gen 9 argument.

- **Rides along with the FE work for the BE connection** (his call, 2026-08-06 — not
  worth a separate branch):
  - **Log an extra exercise the plan didn't prescribe.** Needs no AI; the Log schema
    already carries it (`patternId` + `setsLogged`). Week 3 proved the cost — two sets
    of Smith squats on D3 and more on D6 exist only as prose inside a
    `seated_calf_raise` note, so the generator never saw them.

    **Shape, his call 2026-08-06:** pick the movement from the library list, and the
    entry arrives carrying recommended values. Picking from a list is not filling a
    field, so this survives `lazy-user-design-law` where an empty "add exercise" form
    would not. The recommended values should come from **his own last logged numbers for
    that pattern** — the store already holds every week under `workouter:plan:<n>` /
    `workouter:draft:<n>`, so it is a lookup, not new authored data; blank when there is
    no history. That also matches the baseline rule the skill already uses.

    **This forces the unplanned flag.** `schema.md` says the targets are what make a log
    readable alone — `[{60,8},{60,7}]` is strong against a target of 6 and a miss against
    10. If a *guessed* target rides in the same field as a *prescribed* one, the
    generator's progression rules read them identically, and a guess treated as a
    prescription is the app generating progression instead of steering it. One boolean.

    **Worth knowing what this quietly buys:** most of `ai-connection.md` §2.1, with no
    model. The doc argued a mid-session swap matters less as a rescue than as him telling
    the app what the gym actually has — W2D2, `chest_supported_row` busy, "I did
    something else because this machine was not available" — and assumed that needed a
    live coach. A picker captures the *what*.
  - **History screen gives no feedback when a week is made active.** The button text
    doesn't change, so nothing confirms the switch. `history.tsx:122`.

## The actual goal

**Superseded 2026-09-28:** the actual goal is a tool-using agent that plans the week; see
`AGENTS.md`. The notes below are the record of how the backend thread got here.

- **[gen 11] The AI connection**, and what to offload to it. You want the *teaching*
  half — `docs/ai-connection.md` is a design doc, not a walkthrough. Your rulings
  stand: step 0 is the plan creator, written at home ([gen 15]), and connectivity is
  not an architectural fork ([gen 14]).

- **The backend / multi-user thread — PARKED 2026-08-07, and this is where we pick up.**
  The decoupling question that parked it on 2026-08-06 is **closed**. Read
  `backend-and-multiuser-thread` from memory before saying anything; the short version:

  **Settled 2026-08-07.** The app is the view layer, the API is the data layer. Generate
  Plan is a button — generation online, execution in the gym offline. Identity is the
  device ID, one person one device, credentials deferred. Fresh install is an empty app
  plus four onboarding questions. No gym inventory and no stations: rungs belong to the
  person and are discovered from what gets logged. Implement is not part of a movement's
  identity — only of what its number means.

  **Route A — config layering — CLOSED 2026-08-09** (`docs/decisions.md`). Three layers,
  not four: global movement library + global loading defaults, both bundled and
  build-gated, and the person (profile + history) over the wire. His ruling killed the
  per-user equipment diff — a missing 3kg rung costs one rounding step; a config layer to
  describe its absence costs a screen, a sync path and a migration. Diagrams stay
  build-gated by construction. Falls out: `gym-profile.json`'s `movements` map belongs in
  the movement library.

  **Route B — API shape — CLOSED 2026-08-09** (`docs/decisions.md`). The DB holds profile
  + history keyed by device ID; requests don't carry them, so a generation request costs
  the same in week 40 as in week 4. Four endpoints, `PUT` on a week so amending works,
  `libraryVersion` the one guard, prompt and digest server-side, response is the existing
  `PlanSchema`. Paste-import stays as the fallback.

  **Token budget — MEASURED 2026-08-09** (was owed since 2026-08-06). A naive request
  that sends everything the skill reads is ~22.5k input tokens. The 72-id enum was never
  the problem (~309). The waste is the full movement library at ~9.9k, of which cues /
  `spotIt` / `youtube` are ~8.7k the model does not need — the app already renders them.
  Trimmed lands ~11k, and **history is the growth term**: ~1.7-2.2k per logged week, so it
  passes the rules in weight around week 8. That is the argument for a per-movement digest
  rather than raw logs — same lookup the unplanned-exercise picker needs.

  **Both routes are now closed.** `workouter-api` was scaffolded 2026-08-27; the running
  order for milestone 1 was settled 2026-08-30 — see the block below.

- **[BE] Trim the rules — DONE 2026-08-11, PROMOTED 2026-08-27.** v2 lives at
  `~/Documents/personal/workout/skill-v2/` and is now **the installed skill** —
  `npm run promote-skill` copies it, `:check` reports drift. v1 is archived at
  `../skill-v1-archive` (deliberately *not* under `~/.claude/skills`: any directory
  there with a SKILL.md registers as a skill, so an archive left in place becomes a
  second competing workout skill). Promotion also carries `user-profile.json`, which
  v1 had no equivalent of — the person was inline prose there. `SKILL.md` 5,280 → ~2,250 tokens, the person
  extracted to `references/user-profile.json`. Writeup in `docs/decisions.md`
  (*"Shrinking the skill to fit a small model"*). Three things worth carrying forward:
  - **The references were always the bigger prize.** Projecting the movement library to what
    the generator actually uses and folding in `gym-profile`'s movement map: **~11,380 → ~1,280
    tokens.** Not new — it was measured 2026-08-09 and is in the token-budget note above.
  - **A real rule gap, present in both versions:** rule 4 says when a pain override *fires*
    and never says how it *clears*. A clean later exposure of the same movement at the same
    load should retire it, or one pain report parks a load forever. Clause added to v2 only.
  - **Confidence is low and specifically unmeasured.** What was tested was Claude reading a
    shorter file, not `gpt-oss-120b` reading it. ~85% safe for a frontier model, **~30% and
    unmeasured for the target.** The cut prose was disproportionately *justification*, which
    is exactly the scaffolding a small model might need.

- **[BE milestone 1] Replay weeks 1-3 offline and diff against week 4.** New repo
  `workouter-api` under `~/Documents/personal/workout/`, not a monorepo. **Language: Go
  (decided 2026-08-11).** Prompt assembly + the digest + validation, run against the real
  weeks in `../plans and logs/`. **Needs no API key, no network, no DB, no app change** — it
  answers the only question that can sink the whole design: does a non-Claude model,
  constrained to the schema, produce something as good as the week 4 you actually trained?
  Everything else (routes, EC2, Caddy) is plumbing that is worthless if the answer is no.

  **Scaffolded 2026-08-27, by him.** `workouter-api/` exists beside this repo with
  `go mod init workouter-api` (go 1.27). First slice written the same day and it runs:
  `internal/model` (types), `internal/load` (reads `../skill-v2/` and `../plans and
  logs/` in place — nothing is copied into the repo, because a second copy of the
  library is the drift `sync-skill-data` exists to prevent), `internal/digest`
  (per-movement history), `internal/prompt` (assembly + the library projection), and
  `cmd/measure`. Builds and vets clean. It sends nothing and needs no key: the
  question it answers is whether a request can be legal at all, and that is answerable
  offline.

  **Blocked on payload size, not on a key.** Groq's free tier needs no card, but 8K TPM is
  per-request-fatal and v1-rules + one week's log is ~9,800 tokens *before* references. The
  projection above plus a compacted log is what makes the request legal — the digest is a
  precondition, not an optimisation.

  **MEASURED 2026-08-27** (`go run ./cmd/measure`, all five weeks on disk, week 6 request):

  | block | ~tokens | | block | ~tokens |
  |---|---|---|---|---|
  | rules (`SKILL.md`) | 2,471 | | ladders | 430 |
  | person (`user-profile.json`) | 2,039 | | history (5 weeks, digested) | 2,144 |
  | library (projected) | 1,038 | | task | 24 |
  | | | | **TOTAL** | **8,146** |

  Untrimmed, the same request is 16,749. Two things are now settled and one is not:

  - **The projection works.** The library drops 9,641 → 1,038, which is the 2026-08-09
    estimate (~11,380 → ~1,280) holding up under measurement.
  - **History has stopped being the growth term.** All five weeks digest to 2,144 tokens
    against ~1.7-2.2k *per week* raw. The line above — "the log is now the largest single
    item" — is no longer true; it is now the third largest and grows slowly.
  - **It is still 8,146, and the two untouched blocks are the big ones.** `SKILL.md` at
    2,471 and `user-profile.json` at 2,039 have never been trimmed for the wire, and a
    real share of the profile is coach-facing prose rather than data (`openIssuesNote`
    explaining what an entry must contain, `retiredIssues`, the equipment `consequence`).
    **Open decision, his: trim the rules or trim the person.** Same move that just worked
    on the library.

  **Caveat on every number above:** bytes/4, not a tokenizer. It ranks blocks and catches
  an order-of-magnitude mistake; it does not settle 8,146 against 8,000. tiktoken's tables
  are unreachable from both of Claude's shells, so the honest number is either tiktoken run
  on his own machine or `usage.prompt_tokens` from the first call ever made.
  *(Answered 2026-09-07: `internal/tokens` runs o200k_base in-process on the Mac and was
  calibrated against Groq before it was trusted. Every number above is superseded by
  `go run ./cmd/budget`.)*

- **[BE] Contract between the Go validator and the app's Zod one — OPEN, no ruling.**
  Proposal on the table: golden fixture JSONs (valid + invalid plans) that both test suites
  read, so drift fails CI instead of reaching the phone. Raised 2026-08-11, not decided.

- **One ruling owed from 2026-08-07:** `docs/decisions.md` (`332b2c9`, *"A movement and a
  station are different things"*) argues for stations and puts them ahead of the DB. Your
  rulings since contradict it. Amend or supersede?

- **Plan-generator diagnosis — done 2026-08-06** against weeks 1-3 in
  `../plans and logs/`. The knee half is **closed by your ruling**: plans don't need to
  mention it at all, and the structural handling (leg press mid-session, never first) was
  in week 3 anyway — only the explanation had gone. The monotony half was **two causes,
  not one**: rotation does happen but *oscillates* between two sets, because the skill
  sees one week and has no memory of what it last prescribed; and the anchors run twice a
  week at flat loads, which is by design and is what actually feels repetitive. Week 3
  held nearly everything flat for the shoulder, stacking the two. Week 4 answers it by
  moving nine loads and splitting the two pull days heavy/light.

  **Still open from this, and it blocks multi-week context:** `patternId` lineage.
  `chest_press_machine` → `seated_chest_press`, `leg_curl` → `seated_leg_curl`,
  `hip_adductor_abductor` → `hip_abduction` + `hip_adduction`. Not drift — the library
  got *more precise*, and correctly. But feed three weeks to a model as-is and it sees
  new movements with no history exactly where history matters. A DB keyed on `patternId`
  inherits this.

  **The squat-frame half is CLOSED by his ruling 2026-08-11:** a horizontally-locked free
  bar *is* free-bar squats — it blocks fore-aft travel only, so it takes the `barbell` basis
  (bar not counted) and the Smith keeps its own. Two implements, not one unrepresentable
  machine. Still open: **two chest presses** and **two lat pulldowns**, where the numbers
  genuinely are not comparable and nothing in the log says which machine was used.

---

**Workflow:** every feature this cycle branches off `dev/0.0.1` and merges back into it.
`main` takes one merge at the weekend, and that merge is what fires the EAS build. Fixes
queue here against the next build rather than triggering one.

**Build status, updated 2026-08-30:** `dev/0.0.1` merged to `main` as PR #20 (the weekend
merge, taken early because the pass fixed a launch-brick and a log-misattribution bug he
was still training under). CI passed; **the EAS build did not run on that merge** —
`expo/expo-github-action@v8` defaults to yarn for its global install of `eas-cli` and
exited 1, before the token was read. Fixed on `chore/ci-eas-packager` (`packager: npm`,
commit `af09bea`), **now merged to `main` as PR #21** — `main` is at `a4476a6`. The
08-27 note calling that branch unpushed is superseded.

**Still unverified from here:** whether the PR #21 merge actually fired a build, and
whether `EXPO_TOKEN` exists. The earlier run died upstream of the token, so a missing
secret surfaces as the *next* failure, not the last one — the packager fix and a working
token are two separate things and only one of them is confirmed. **Check the Actions tab
before assuming an APK exists**; as of the last local check, none of the stability pass
has been confirmed on the phone.

---

**Closed:** tab transition flicker (2026-08-06 — Android wrapped every tab swap in a
`MaterialFadeThrough` cross-fade, so mid-fade *both* scenes were translucent and the
window background showed through; `disablePageAnimations` skips the transition.
Confirmed fixed on the emulator by him. Two earlier attempts missed: theming
`NavigationContainer` reaches nothing when the tab bar is native, and a `sceneStyle`
background cannot survive the scene itself being alpha-faded) · `kneeSensitive` deleted and skill synced (2026-08-06, `decisions.md`) · gen 9 (state management — plain context stays, argued on returns in
`docs/decisions.md` 2026-08-06; reopens only if a second screen reads `draft` or the
store gains remote state) · leaving Expo step one (PR #17 — `expo-haptics` removed, `expo-router` →
React Navigation; built and installed 2026-08-01, tab bar confirmed working on device) ·
gen 1a / gen 1b (haptics — the silence is fine on device, settled, not reopening) ·
dialog 1 (the export dialog's call site decided its three states three times, now once) ·
gen 13 (README rewritten) · gen 10 (harness reaches components needing providers;
ladder + sheet-mounting tested) · gen 8 (sheet opens without mounting the whole day) ·
gen 2 (ladder track derives from `fontScale`) · hero-card 1 (split, PR #13) · sheet 1
(gorhom, PR #11) · error-boundary 1 (PR #13) · gen 3 (font scaling, PR #14) · gen 4
(hitSlop, PR #13) · gen 5 (Court track slot, PR #13) · gen 6 (gorhom, PR #11) · gen 7
(bounce gone — `SHEET_MOTION` is 200ms `Easing.out(cubic)`) · gen 12 (you were right
about `react-native-bottom-tabs`) · gen 14, gen 15 (your rulings) · hero-card 2 (dropped
2026-07-31 — you want to live with the updated card on the phone first) · palette ruling
(`done → bg-ink` stands).
