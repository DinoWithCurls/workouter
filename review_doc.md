# Review queue

Open items only. Original numbering kept in brackets so older notes still map.
Closed items are listed at the bottom, one line each.

## Ready to do — no build needed, pure JS on the dev client

- **More component tests.** The harness reaches any component (`test-utils.tsx`), and
  `hero-card`, `rung-ladder` and the sheet's mounting rule use it. Untested still:
  `dialog`, `day-selector`, `receipt`, `pill`, `error-boundary`. Not urgent — worth
  doing as each is next touched rather than as a sweep.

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

  **Two routes left, and he wants both — one session, in this order:**
  1. **Config layering** — what resources exist and who owns each (global library /
     global loading defaults / thin per-user diff / person profile).
  2. **API shape** — endpoints, bodies, where the rules live, what the app caches.

  They aren't independent: 1 decides what exists, 2 is the wire format for it. Doing 2
  first means guessing 1.

  **Owed before either finishes:** does v1 need a DB at all (the app already holds every
  week in AsyncStorage, so a stateless server is a real option and it collapses the
  2026-08-06 ruling that the DB owns past weeks); do diagrams stay build-gated (they
  cannot cross the wire — `src/components/diagrams/index.tsx` is 72 compiled SVG
  components keyed by `patternId`, and that is the hard floor under the whole
  decoupling); and the unmeasured token budget from 2026-08-06.

- **Two rulings owed from 2026-08-07, both flagged and neither answered:**
  - `docs/decisions.md` (`332b2c9`, *"A movement and a station are different things"*)
    argues for stations and puts them ahead of the DB. Your rulings since contradict it.
    Amend or supersede?
  - **The load basis still confuses him every training day** — *"whether I have to do 5kg
    total or 5kg each side"*, on curls and hammer curls, the two most frequent movements
    in the week. The `KG / DUMBBELL` label is a **failed** fix, not an applied one. Not
    yet queued as an item because you hadn't ruled; it belongs here.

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
  inherits this. Related: the gym has **two guided squat frames** (counterbalanced Smith,
  and a locked barbell whose 20kg bar counts) and **two chest presses** and **two lat
  pulldowns** — `gym-profile.json` puts bar weight on the *implement*, so it cannot tell
  them apart.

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
