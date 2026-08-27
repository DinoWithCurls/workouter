# Review queue

Open items only. Original numbering kept in brackets so older notes still map.
Closed items are listed at the bottom, one line each.

## Ready to do — no build needed, pure JS on the dev client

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
    `implement` only when a pill was tapped, so 62 of 74 logged rows say nothing about what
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

  **Both routes are now closed. Nothing is scaffolded yet — next is milestone 1.**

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

  **Nothing is scaffolded — no directory, no `git init`.** He has declined repo creation
  twice; do not run it unprompted.

  **Blocked on payload size, not on a key.** Groq's free tier needs no card, but 8K TPM is
  per-request-fatal and v1-rules + one week's log is ~9,800 tokens *before* references. The
  projection above plus a compacted log is what makes the request legal — the digest is a
  precondition, not an optimisation. **The log is now the largest single item.**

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
