# Library expansion — implementation plan

**Status: Phases A, B and C BUILT 2026-07-21 on `feat/library-expansion`.**
42 → 72 patterns, 31 new diagrams, all tests green, all three new coverage floors
proven by deliberate failure. Both open decisions were answered by him the same
day: **Smith bench is the prescribable one**, and **`machine_crunch` →
`seated_crunch`** is confirmed.

**Phase D (ship) is deliberately not started** — it needs a week boundary, an EAS
build and a phone install. §9 below is the paste-ready `SKILL.md` text for that step.

*(Original plan text follows, unedited.)*

---
Executes steps 2–3 of `docs/library-research.md`, which is the source of truth for
*what* and *why*. This document is only *how* and *in what order*.

**Scope:** 42 → ~72 patterns. ~31 new diagrams, 6 renames, 3 splits, 1 new muscle
category. One branch, one build, one install.

---

## 0. The scheduling constraint — read this first

**`week-2-plan.json` references four ids that this branch renames or splits:**
`chest_press_machine`, `hip_adductor_abductor`, `incline_walk_cycle`, `leg_curl`.

The installed app validates an imported plan against its own bundled library, so
once the new build is on the phone, **week 2's plan file can no longer be
imported.** It is already imported and living in app state, so normal training is
unaffected — but if he reinstalls or clears data mid-week, the plan is
unrecoverable from that file.

Two consequences, both binding:

1. **Ship at a week boundary.** Install the new build *after* week 2 is logged and
   exported, never mid-week.
2. **Week 3's plan must be generated from the new library**, after the skill is
   synced — not before.

If a mid-week install becomes necessary anyway, the fallback is to hand-edit the
four ids in `week-2-plan.json` and re-import. Cheap, but only if remembered.

---

## 1. Branch

```
git checkout -b feat/library-expansion
```

Standing instruction: schema-touching work goes on a branch. This is the most
schema-touching change the project has had.

---

## 2. Phase A — the non-drawing changes

Fast, fully covered by tests, and independently verifiable. Do this first so the
long diagram batch starts from a green tree.

### A1. Renames

Rule established with him: **the id names the movement's geometry, not the object
in your hand.**

| from | to | notes |
|---|---|---|
| `dumbbell_romanian_deadlift` | `romanian_deadlift` | gains `barbell` implement |
| `single_arm_dumbbell_row` | `single_arm_row` | also cable-capable |
| `incline_dumbbell_curl` | `incline_curl` | bench angle is the distinction |
| `chest_press_machine` | `seated_chest_press` | "seated" is the real contrast with a lying bench press |
| `machine_crunch` | `seated_crunch` | **lowest confidence — confirm before doing** |
| `leg_curl` | `seated_leg_curl` | seated-only gym; cues rewritten, diagram redrawn |

**Not renamed: `smith_machine_squat`.** The fixed bar path changes the movement,
the balance demand and the fear profile. It is not "a squat loaded with a Smith."
Same reasoning will apply to `smith_machine_bench_press`.

**Rename safety:** logged sets are keyed by `${dayNumber}:${exerciseIndex}`
(`src/store/log.ts`), **not** by patternId, so no stored history breaks and no
migration is needed. Only plan JSON files carry ids — hence §0.

### A2. Splits

| from | to | why |
|---|---|---|
| `hip_adductor_abductor` | `hip_abduction` + `hip_adduction` | one station, two movements, two loads. His current 2+2 usage logs both under one weight column, so **do not migrate the old history** — treat as a fresh start |
| `incline_walk_cycle` | `treadmill_incline_walk` + `stationary_cycle` | a treadmill and a bike in one pattern |

`stationary_cycle` gets `romVariants` for upright vs recumbent — cardio is logged
in time, not load, so a second full pattern would buy no separate progression.

### A3. Data fixes

- `shrug`: muscle `"shoulders/traps"` → `"shoulders"`. It currently matches no
  category and counts toward no floor.
- New implements: `lateral_raise` += `pin_stack`, `plate_loaded`;
  `hip_thrust` += `barbell`, `plate_loaded`; `shrug` += `barbell`;
  `romanian_deadlift` += `barbell`.

### A4. Test changes

In `src/data/__tests__/movement-library.test.ts`:

```
MIN_PER_MUSCLE = {
  arms: 4, back: 4, chest: 4, core: 4,
  legs: 6, shoulders: 4, cardio: 3, forearms: 2,
}
```

`forearms` is the point — a category with no floor can never fail. `cardio` rises
from 1 because the split makes 1 meaninglessly low. `shoulders` rises to 4 once
`shrug` actually counts.

**Verify a floor by breaking it deliberately** (raise one, watch it fail, put it
back). A floor nobody has seen fail is a floor nobody knows works.

### A5. Gate

`npm test` green, with the diagram test **expected to fail** for any pattern added
before its drawing exists — so add JSON entries and diagrams together per batch in
Phase B, not all JSON up front.

---

## 3. Phase B — the ~31 diagrams

The real work. `src/components/diagrams/index.tsx`, hand-drawn SVG, one per
pattern, enforced by a test in both directions (no pattern without a diagram, no
diagram without a pattern).

**Batch by visual archetype, not by muscle.** Diagrams within an archetype share
geometry — the figure, the bench, the stack — so drawing them together is
substantially cheaper than drawing them in muscle order, and it keeps the visual
language consistent.

| batch | archetype | patterns |
|---|---|---|
| B1 | **Lying on a bench** | barbell bench, Smith bench, dumbbell bench, dumbbell fly |
| B2 | **Standing with a bar** | overhead press, bent-over row, deadlift, upright row, wrist curl, reverse curl |
| B3 | **Standing with dumbbells** | dumbbell shoulder press, front raise, farmer's walk |
| B4 | **Seated machine** | machine bench press, wrist curl machine, hip abduction, hip adduction, seated leg curl *(redraw)* |
| B5 | **Cable** | face pull |
| B6 | **Plate-loaded / frame** | T-bar row |
| B7 | **Bodyweight** | push-up, pull-up, dip, hanging knee raise, back extension |
| B8 | **Single-leg** | Bulgarian split squat, walking lunge, step-up |
| B9 | **Cardio** | treadmill, cycle, elliptical, rower, curved runner |

Each pattern lands as one commit-sized unit: **JSON entry + diagram + gym-profile
mapping + YouTube link**, so the tree is green at every step.

**YouTube links** follow the existing convention — a *search-query* URL
(`youtube.com/results?search_query=<movement>+form`), not a hand-picked video.
Deterministic, and it can't rot into a dead link mid-session.

---

## 4. Phase C — prescription policy

Library membership and prescribability are different things. Three patterns go in
but stay **unprescribed** until he says otherwise:

- `barbell_back_squat` — existing rule, unchanged.
- `barbell_bent_over_row` — a loaded spinal hinge; `chest_supported_row` already
  covers the pattern safely.
- `deadlift` — same reasoning, more so.

**Open decision, his to make:** `barbell_bench_press` vs
`smith_machine_bench_press`. He trains alone, and an unspotted barbell bench is the
only movement in this catalog with a pinned-under-the-bar failure mode. The Smith
version has no such mode and is the exact analogue of the squat on-ramp he is
already using. Recommendation is Smith-first, barbell on his word — but this is
his call to make, not the tool's.

Encoded in `SKILL.md`'s equipment/prescription rules, not in the app.

---

## 5. Phase D — ship, in this exact order

Order is load-bearing. **Never let the skill's library get ahead of the phone's** —
a plan naming a patternId the installed build doesn't know fails import while he is
standing in the gym.

1. Merge the branch.
2. **EAS build.**
3. **Install on the phone**, and confirm it opens.
4. `npm run sync-skill-data` — copies both JSON files into the skill.
5. Update `SKILL.md` prose: new movements, the forearms category, the prescription
   policy from Phase C.
6. Re-zip and re-upload the skill to claude.ai.
7. **Then** generate week 3's plan against the new library.

Steps 2–3 before 4 is the whole rule. Skill *prose* can be edited any time; it is
`sync-skill-data` that must wait.

---

## 6. Risks

| risk | mitigation |
|---|---|
| Mid-week install strands `week-2-plan.json` | Ship at a week boundary (§0) |
| 31 diagrams is a long batch; quality drifts late | Archetype batching (§3) keeps geometry reusable and consistent |
| Skill/app drift | Fixed order in §5; nothing enforces this but discipline |
| Renaming `machine_crunch` is low-confidence | Confirm before doing; it is the one rename with no clear winner |
| New patterns get prescribed before he's seen them | Week 3's plan is the first to use them — flag new movements explicitly, as was done for week 2 |
| A floor is added but never proven | Break each new floor deliberately once (§A4) |

---

## 7. Definition of done

- `npm test` green, including the two new floors, proven by deliberate failure.
- 42 → ~72 patterns; every one has a diagram, a YouTube link, and a gym-profile
  implement mapping.
- App and skill libraries byte-identical, verified after sync.
- Build installed and opened on the phone.
- Week 3's plan generated from the new library, new movements flagged.

---

## 8. Why `SKILL.md` was NOT edited when Phases A–C were built

The skill is what *writes* plans. The moment its prose names `barbell_bench_press`,
it can put that id into week 3's JSON — and the phone still runs a build whose
library has 42 patterns, so that plan fails import **while he is standing in the
gym**. §5's ordering exists for exactly this, and prose is only "safe to edit any
time" in the sense that it breaks nothing *on disk*.

So the replacement text lives here instead, and gets pasted in at step 5.

## 9. Paste-ready replacement for `SKILL.md` § "Only prescribe what is known to exist"

Replace the Confirmed / deferred / unverified block with the following. The old
block references six ids this branch renamed (`chest_press_machine`, `leg_curl`,
`hip_adductor_abductor`, `incline_walk_cycle`, `machine_crunch`,
`dumbbell_romanian_deadlift`) and will name movements that no longer exist if it
is left as-is.

> **Confirmed** — he has logged sets for it, named the machine himself, or
> confirmed it in the 2026-07-21 equipment pass:
>
> `lat_pulldown`, `seated_cable_row`, `chest_supported_row`, `straight_arm_pulldown`,
> `bicep_curl`, `hammer_curl`, `concentration_curl`, `preacher_curl`,
> `seated_chest_press`, `incline_chest_press`, `pec_deck_fly`, `cable_crossover`,
> `triceps_pushdown`, `overhead_triceps_extension`, `seated_leg_curl`, `leg_press`,
> `leg_extension`, `hack_squat`, `smith_machine_squat`, `hip_abduction`,
> `hip_adduction`, `calf_raise`, `seated_calf_raise`, `cable_crunch`, `seated_crunch`,
> `stability_ball_crunch`, plus anything on the floor with no equipment (`plank`,
> `side_plank`, `dead_bug`, `push_up`) and anything using only dumbbells.
>
> **Confirmed 2026-07-21 — he answered a full equipment questionnaire.** Adjustable
> cables with a complete attachment set (straight bar, EZ bar, single grips, lat bar,
> rope): `face_pull`, `front_raise`, `upright_row`, cable `lateral_raise`,
> `single_arm_row`. A flat bench free for barbell *and* dumbbell pressing, an
> adjustable/decline bench, and floor space for rows: `barbell_bench_press`,
> `smith_machine_bench_press`, `dumbbell_bench_press`, `machine_bench_press`,
> `dumbbell_fly`, `barbell_overhead_press`, `dumbbell_shoulder_press`,
> `romanian_deadlift`, `barbell_bent_over_row`, `t_bar_row`, `back_extension`.
> A pin-stack forearm machine: `wrist_curl_machine` (plus `wrist_curl`,
> `reverse_curl`, `farmers_walk`). The assisted frame does dips as well as chins:
> `dip`. A captain's chair: `hanging_knee_raise`. Cardio: `treadmill_incline_walk`,
> `stationary_cycle`, `elliptical`, `rower`, `curved_runner`.
>
> **Available but DELIBERATELY NOT PRESCRIBED.** These are in the library so the app
> can render them if he ever asks. Availability and prescribability are different
> questions, and these four are answered by him, not by the tool:
>
> - `barbell_back_squat` — unchanged. Free-bar squats come only once the Smith
>   machine is comfortable. He is [[training-fear-and-avoidance]] frightened of
>   squatting; introducing it early costs the whole leg day.
> - `barbell_bench_press` — **he trains alone, and this is the only movement in the
>   catalog where a failed rep pins him under the bar.** He chose Smith-first on
>   2026-07-21. Prescribe `smith_machine_bench_press` — the fixed rails and the
>   catch hooks remove that failure mode entirely, and it is the exact analogue of
>   the squat on-ramp already working for him. Barbell bench on his word only.
> - `barbell_bent_over_row` — a loaded spinal hinge held for every rep, and
>   `chest_supported_row` already covers the pattern with the lower back removed.
> - `deadlift` — same reasoning, more so.
>
> **No probe budget is needed for the movements above** — the 2026-07-21 pass
> converted the whole inventory in one sitting, so the one-unverified-movement-per-week
> rule now applies only to something genuinely new that comes up later.
>
> **Ruled out, do not suggest:** pullover machine, belt squat, stair climber, lying
> leg curl (his gym is seated-only), separate dip/parallel bars. He answered no to
> each. Note the belt squat specifically: it was the only machine that loads the legs
> heavily with nothing on the spine, so **the Smith remains the sole squat on-ramp.**

Also delete the line *"Still missing from the library: a forearm movement"* — it is
now four movements, and `forearms` is a real muscle category with a test floor of 2.
