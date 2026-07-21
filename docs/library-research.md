# Movement library — coverage research

**Status: research deliverable, 2026-07-21. Nothing here is built.**

Goal, in your words: search what Indian commercial gyms actually stock, compare it
against what you have told me, and produce a bigger catalog — muscle by muscle.

**Method.** Searched Indian commercial equipment manufacturers and their product
catalogues (Jerai, Nortus, Shine Fitness, Bullrock, IndiaMART's gym-machine
category), because a manufacturer's catalogue is a literal enumeration of the
stations that end up on an Indian gym floor. Diffed that against the 42 patterns in
`src/data/movement-library.json` and against everything you have confirmed. Sources
at the bottom.

**Why this beats the first attempt.** The earlier draft enumerated a *generic*
commercial gym from domain knowledge. It skewed Western and it had no source. Three
things below came out of the Indian catalogues specifically and would not have
survived that template.

---

## 1. What the Indian market says that the generic template got wrong

**1.1 Your plate ladder is the Indian national default, not your gym's quirk.**
Indian rubber-plate sets are sold as **2.5, 5, 7.5, 10, 15, 20, 25 kg** — the 7.5
present, the 1.25 absent. That is exactly the ladder in `gym-constraints`, which we
had recorded as a deviation from the Olympic standard specific to you. It is not.
It is what the country sells. Good news for extensibility: `gym-profile.json`'s
plate rungs are probably right for the next Indian user too.

**1.2 The forearm machine is a standard Indian catalogue item.** IndiaMART lists
"Forearms Gym Machine" and "30 Kg Forearm Machine" as ordinary stock. In Western
gym inventories a dedicated wrist/forearm machine is close to extinct — which is
why a generic template would rank it exotic and why the library has **zero forearm
patterns despite you owning the machine**. This is the single clearest case of the
research changing the answer.

**1.3 The pullover machine is alive in India.** Two separate listings
("Heavy Duty Steel Gym Pullover Machine", "CRC Mfit P2 Pull Over Machine"). It has
largely vanished from Western commercial floors. If your gym has one, it is a
genuinely good lat/chest movement with no library entry.

**1.4 The assisted machine is sold as a combo unit.** Shine Fitness lists
"**Assisted Dip & Chin** Machine" — one frame, both movements. So your assisted
pull-up station very likely does dips too, and `assisted_pullup` is using half a
machine.

Also standard in Indian catalogues and absent from the library: **T-bar row**,
**deadlift/shrug frame**, **plate-loaded hip thrust**, **belt squat**, **back
hyperextension ("back hyper")**, **ISO standing & seated lateral raise**, and the
Hammer-style plate-loaded **chest press / shoulder press / mid row** family.

---

## 2. The catalog, muscle by muscle

Legend — **✅ have** (in the library) · **➕ add** · **✂ split** (one pattern doing
two machines' work) · **❓ ask**

### 2.1 Chest — 4 patterns, floor is 4. At the floor.

Indian floors carry: flat/incline/decline Olympic benches, plate-loaded and
selectorized chest press, pec deck, cable crossover, dip station, pullover machine.

| | movement | implement | note |
|---|---|---|---|
| ✅ | `chest_press_machine` | pin_stack | |
| ✅ | `incline_chest_press` | dumbbell, barbell, pin_stack | |
| ✅ | `pec_deck_fly` | pin_stack | |
| ✅ | `cable_crossover` | pin_stack | |
| ➕ | **`barbell_bench_press`** | barbell | **the single most standard lift in any gym, absent** |
| ➕ | **`dumbbell_bench_press`** | dumbbell | flat; incline exists, flat does not |
| ➕ | **`machine_bench_press`** | plate_loaded | **you confirmed you have this machine** |
| ➕ | `dumbbell_fly` | dumbbell | |
| ➕ | `dip` | bodyweight, assist_stack | chest-lean variant; see 2.4 |
| ➕ | `push_up` | bodyweight | free, and a real fallback when a bench is busy |
| ❓ | `machine_pullover` | plate_loaded | India-common — do you have one? |

**Reading:** chest is not "adequately covered at 4," it is *missing horizontal
pressing entirely*. Everything present is a machine or a cable.

### 2.2 Back — 6 patterns, floor is 4.

Vertical pulling is well covered. Horizontal pulling is one machine and one
dumbbell, and there is no free-weight row at all.

| | movement | implement | note |
|---|---|---|---|
| ✅ | `lat_pulldown`, `seated_cable_row`, `chest_supported_row`, `straight_arm_pulldown`, `single_arm_dumbbell_row`, `assisted_pullup` | | |
| ➕ | **`barbell_bent_over_row`** | barbell | |
| ➕ | **`t_bar_row`** | plate_loaded | standard Indian catalogue item |
| ➕ | `pull_up` | bodyweight, assist_stack | the unassisted graduation from `assisted_pullup` |
| ➕ | `machine_high_row` | plate_loaded | Hammer-style iso row |
| ➕ | `back_extension` | bodyweight, plate_loaded | "back hyper" — standard here |
| ⏸ | `deadlift` | barbell | **library it, do not prescribe it** — same treatment as `barbell_back_squat` |

### 2.3 Shoulders — 3 patterns, floor is 3. At the floor, and falsely so.

**`shrug` is filed under muscle `"shoulders/traps"`.** The coverage test filters
`m.muscle === 'shoulders'`, so that string matches nothing and counts toward
nothing. Shoulders reads as 4 and tests as 3. That is a data bug, not a taxonomy
choice — fix it by moving `shrug` to `shoulders`, or by making `traps` a real
category with its own floor.

| | movement | implement | note |
|---|---|---|---|
| ✅ | `shoulder_press_machine`, `lateral_raise`, `rear_delt_fly` | | |
| 🔧 | `shrug` | dumbbell **+ barbell** | fix the muscle string; the deadlift/shrug frame is standard here |
| 🔧 | `lateral_raise` | dumbbell **+ pin_stack, plate_loaded** | ISO lateral raise machines are sold in India; currently dumbbell-only |
| ➕ | **`face_pull`** | pin_stack | best shoulder-health movement there is, and free — you already have cables |
| ➕ | **`barbell_overhead_press`** | barbell | |
| ➕ | `dumbbell_shoulder_press` | dumbbell | machine only today |
| ➕ | `front_raise` | dumbbell, pin_stack | |
| ➕ | `upright_row` | pin_stack, barbell | |

### 2.4 Arms — 8 patterns, floor is 4. Over-served.

Eight ways to curl. The only genuine hole is the dip.

| | movement | implement | note |
|---|---|---|---|
| ✅ | six curl variants + `triceps_pushdown` + `overhead_triceps_extension` | | |
| ➕ | **`dip`** | bodyweight, assist_stack | **use `romVariants`** — upright = triceps, leaning = chest. This is exactly the second axis the field was built for |
| ➕ | `close_grip_bench_press` | barbell | low priority, arrives free once a bench exists |

### 2.5 Forearms — 0 patterns, no category, no floor. 🔴

You own a pin-stack forearm machine. There is no `forearms` muscle in
`MIN_PER_MUSCLE`, so **no test can ever fail for this**. It is the cleanest example
of the thing this whole document exists to catch: absence produces no error.

| | movement | implement |
|---|---|---|
| ➕ | **`wrist_curl_machine`** | pin_stack — **the machine you own** |
| ➕ | `wrist_curl` | dumbbell, barbell |
| ➕ | `reverse_curl` | dumbbell, barbell |
| ➕ | `farmers_walk` | dumbbell |

Plus: add `forearms: 2` to the coverage floors.

### 2.6 Legs — 12 patterns, floor is 6. Best-covered muscle, two real holes.

| | movement | implement | note |
|---|---|---|---|
| ✅ | `leg_press`, `leg_extension`, `hack_squat`, `smith_machine_squat`, `goblet_squat`, `hip_thrust`, `dumbbell_romanian_deadlift`, `calf_raise`, `seated_calf_raise` | | |
| ⏸ | `barbell_back_squat` | barbell | in the library, **not to be prescribed until you say so** |
| ✂ | `leg_curl` → **`lying_leg_curl`** + **`seated_leg_curl`** | pin_stack | two machines, different hip angle, different hamstring emphasis. **Same bug we split `calf_raise` for last week** |
| ✂ | `hip_adductor_abductor` → **`hip_abduction`** + **`hip_adduction`** | pin_stack | one frame, two opposite exercises |
| ➕ | **`bulgarian_split_squat`** | bodyweight, dumbbell | **there is no single-leg work in the library at all** |
| ➕ | **`walking_lunge`** | bodyweight, dumbbell | |
| ➕ | `step_up` | bodyweight, dumbbell | |
| 🔧 | `dumbbell_romanian_deadlift` | **+ barbell** | see the naming note in §3 |
| 🔧 | `hip_thrust` | **+ barbell, plate_loaded** | plate-loaded hip thrust machines are sold here |
| ❓ | `belt_squat` | plate_loaded | India-common, and **loads the legs with nothing on the spine** — worth asking about given the squat situation |

### 2.7 Core — 7 patterns, floor is 4. Healthy.

| | movement | implement | note |
|---|---|---|---|
| ✅ | `machine_crunch`, `cable_crunch`, `stability_ball_crunch`, `plank`, `side_plank`, `dead_bug`, `pallof_press` | | |
| ➕ | **`hanging_knee_raise`** | bodyweight | captain's chair — standard, and the main missing core pattern |
| ➕ | `ab_wheel` | bodyweight | |
| ➕ | `russian_twist` | bodyweight, dumbbell | |

### 2.8 Cardio — 1 pattern, floor is 1. 🔴

`incline_walk_cycle` is **a treadmill and a bike in one pattern**. You use a bike
*and* an elliptical, and neither has an honest entry.

| | movement | note |
|---|---|---|
| ✂ | `incline_walk_cycle` → **`treadmill_incline_walk`** + **`stationary_cycle`** | |
| ➕ | **`elliptical`** | **you use it** |
| ❓ | `rower`, `stair_climber` | standard on Indian floors |

Raise the cardio floor to 3 once split.

---

## 3. Structural findings

**3.1 Four instances of one bug: a pattern standing in for two machines.**
`calf_raise` was the fifth and we split it by hand last week. Still live:
`leg_curl`, `hip_adductor_abductor`, `incline_walk_cycle`. This keeps happening
because nothing in the repo enumerates *stations* — see 3.3.

**3.2 The library breaks its own naming rule.** `movement-library.json` says a
patternId must reference a movement, "never a gym-specific machine name." But
`dumbbell_romanian_deadlift`, `single_arm_dumbbell_row`, `incline_dumbbell_curl`,
`machine_crunch`, `chest_press_machine` and `smith_machine_squat` all bake the
implement into the id. That is why adding a barbell RDL looks like a new pattern
when it is really a new implement on an existing one. Worth deciding before adding
~40 more ids, because the new ones will copy whatever convention is there.

**3.3 The station layer still has nowhere to live.** Confirmed by the research
rather than weakened by it: the manufacturers' catalogues are organised by
*station*, and the library has no such concept — `spotIt` is prose on a movement,
un-enumerable and un-diffable. Setup (seat height, pad position), pulley height and
bench angle have no home. My recommendation is unchanged from yesterday: this is
the first concrete question of the AI-connection work, not a thing to build now.

---

## 4. What this would cost

| tier | what | count |
|---|---|---|
| **1 — confirmed** | Things you own or use, plus the three conflation splits: machine bench press, forearm machine, elliptical, `leg_curl` split, `hip_adductor_abductor` split, cardio split, `shrug` muscle fix | **~10** |
| **2 — standard, high value** | barbell + dumbbell bench, overhead press, bent-over row, face pull, T-bar row, dip, pull-up, Bulgarian split squat, lunge, hanging knee raise, back extension | **~13** |
| **3 — nice to have** | pullover, belt squat, step-up, front raise, upright row, ab wheel, russian twist, farmer's walk, reverse curl, rower, stair climber, close-grip bench | **~14** |

42 → **~79 patterns** if all three tiers land.

**The binding cost is diagrams.** Every pattern needs a hand-drawn SVG in
`src/components/diagrams/index.tsx` (648 lines, 42 diagrams, one per pattern, and
a test that fails if any pattern lacks one). ~37 new diagrams is the real work here
— the JSON is the easy half. Strong argument for landing tier 1 alone first: it is
ten diagrams, it fixes everything provably wrong, and it needs no decisions from
you beyond the questions below.

---

## 5. His answers — 2026-07-21

### ✅ Confirmed available

**Cables — yes to both.** Adjustable-height pulley *and* a full attachment set:
straight bar, angled (EZ) bar, single hand grips, long angled lat bar, rope.
→ unlocks `face_pull`, `front_raise`, `upright_row`, cable `lateral_raise`,
and gives most cable movements a correct attachment to name.

**Free weights — yes to all.** Flat bench free for barbell **and** dumbbell
pressing, adjustable/decline bench available, and floor space for rows and
deadlifts. → this is the big one: it unlocks horizontal pressing, which the
library has none of.

**Forearm machine — pin stack, same as the lat pulldown, no pulleys.**
→ `wrist_curl_machine` maps to `pin_stack`, 5kg rungs. No new implement needed.

**Cardio — rower, treadmill, cycles, elliptical**, plus two unidentified machines
(see below).

**Hip machine — one frame, pads realigned.** Split into `hip_abduction` +
`hip_adduction` anyway: two movements, two loads, two diagrams, one station.
He currently does 2 sets each = 4 sets logged under one id at one weight, so the
existing history for this movement is two exercises averaged and **should not be
migrated** — treat the split as a fresh start.

**Leg curl — seated only, no lying version.** → rename `leg_curl` →
`seated_leg_curl`, rewrite the hedged "Seated/Lying" name and the generic cues to
be seated-specific. Do **not** add `lying_leg_curl`: the coverage test requires
every pattern to be loadable by an implement in `gym-profile.json`, so the library
is constrained to this gym. (Noted for later — that constraint is why the library
can't double as a general reference for a second user. Same family as the
gym-profile-as-bundled-config finding.)

### ✅ Second round, all answered

- **Bent-over row** — possible. *Available ≠ prescribed:* it is a loaded spinal
  hinge and `chest_supported_row` already covers the pattern safely. Goes in the
  library **unprescribed**, same handling as `barbell_back_squat`.
- **Back hyperextension** — yes. **T-bar row** — yes.
- **Pullover machine** — no. **Belt squat** — no. Both dropped.
  Worth noting: the belt squat was the only machine that loads legs heavily with
  nothing on the spine, so the **Smith remains the sole squat on-ramp**.
- **Curved runner** — confirmed. **Recumbent bike** — confirmed; folded into
  `stationary_cycle` as a `romVariant` rather than its own pattern, because cardio
  is logged in time, not load, so a second pattern buys no separate progression.
- **Smith** — can **bench** on it; rowing on it he doesn't know, so dropped.
- **Assisted machine does dips** — yes. **No separate dip/parallel bars**, so `dip`
  is assist-stack only, with `romVariants` for upright (triceps) vs leaning (chest).
- **Captain's chair** — yes → `hanging_knee_raise`.
- **Stair climber** — no. Dropped.

### ⚠ One decision left: barbell bench vs Smith bench

He trains alone. **An unspotted barbell bench press is the only genuinely dangerous
movement in this catalog** — a failed rep pins the lifter under the bar, which is
not true of a failed squat in a rack or any machine here. `smith_machine_bench_press`
is the fixed-path version with no such failure mode, and it is the exact analogue of
the squat on-ramp already in place. Both go in the library; **which one may be
prescribed is his call**, not an inventory question — the same way free-bar squats
are deferred by him rather than by the tool.

---

## 6. Final catalog — 42 → ~72

| muscle | now | after | added |
|---|---|---|---|
| chest | 4 | 10 | barbell bench, **Smith bench**, dumbbell bench, machine bench, dumbbell fly, push-up |
| back | 6 | 11 | bent-over row *(unprescribed)*, T-bar row, back extension, pull-up, deadlift *(unprescribed)* |
| shoulders | 3 | 9 | face pull, overhead press, dumbbell shoulder press, front raise, upright row, + `shrug` moved in |
| arms | 8 | 9 | dip (assist stack, two rom variants) |
| **forearms** | **0** | **4** | wrist curl machine, wrist curl, reverse curl, farmer's walk — **new category + floor** |
| legs | 12 | 16 | Bulgarian split squat, walking lunge, step-up, hip abduction, hip adduction |
| core | 7 | 8 | hanging knee raise |
| cardio | 1 | 5 | treadmill, cycle (+recumbent variant), elliptical, rower, curved runner |

**~31 new diagrams.** Non-drawing work: `seated_leg_curl` rename + redraw, the four
implement-naming renames (§3.2), `shrug`'s muscle string, new implements on
`lateral_raise`, `hip_thrust` and `romanian_deadlift`, a `forearms` floor, and a
raised `cardio` floor.

Land as **one branch, one build, one install** — schema-touching work goes on a
branch by his standing instruction, and three reinstalls for one catalog is three
too many.

---

## Sources

- [Jerai Fitness — product range](https://www.jeraifitness.com/) and [gym equipment catalogue](https://www.jeraifitness.com/gym-equipment-products)
- [Shine Fitness — commercial machine catalogue](https://shinefitness.in/)
- [Nortus Fitness](https://www.nortusfitness.com/) and [top Indian manufacturers overview](https://www.nortusfitness.com/blog/top-10-gym-equipment-manufacturer-in-india)
- [IndiaMART — gym machine category](https://dir.indiamart.com/impcat/gym-machine.html?biz=10)
- [Bullrock Fitness — plates](https://bullrockfitness.com/product-category/plates/)
- [IndiaMART — rubber weight plates (kg denominations)](https://dir.indiamart.com/impcat/rubber-weight-plates.html)
