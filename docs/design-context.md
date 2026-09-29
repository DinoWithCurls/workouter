# GymTracker: context for the UI redesign

How to use (not part of the context):

- Paste everything below the line into the design tool as your first message.
- Give the tool nothing else from the current app: no code, no linked repo, no screenshots,
  no design system. The current look is left out on purpose, so the design starts fresh.
- All sample data is invented. None of it is anyone's real training or medical history.

---

## Product name & platform
- GymTracker (working name).
- Android phone app, portrait. iOS comes later.
- Used mostly offline, on a gym floor.

## Brand identity
- None yet. Nothing from the current app's look carries over: no colours, type, components
  or layouts. Propose a visual direction.

## 1. What the app does

GymTracker is a gym logbook with a coach attached. The coach is an AI planner that writes
the week's training plan. The app shows that plan at the gym, records what the lifter
actually did, and hands that record back, so next week is planned from what really
happened.

The work is split in two:
- **The coach decides**: which exercises, how many sets and reps, what weight, and why.
- **The app decides nothing.** It shows the plan, records what happened and hands it back.
  It never suggests a weight, never changes a plan and never nudges.

The weekly loop:
1. **Get the week's plan.** Today the lifter pastes a plan (JSON) from an AI chat assistant,
   or opens it as a file. Soon the lifter will tap to request next week's plan; an AI
   planner on a server builds it, and it's ready a few minutes later.
2. **Train.** A week has as many sessions as the coach sets; so far that has been 5 or 6.
   A session is one gym visit, such as "Push A": 5 to 7 exercises, mostly 3 sets each.
3. **Log.** Record each set, rate how each exercise felt, and note anything worth saying
   (pain, a busy machine, a swap).
4. **Hand the log back.** Today: copy it or share it as a file. Soon: it uploads to the
   server.
5. The coach reads the log and writes next week.

Who uses it, and where:
- **In the gym, between sets.** This is most of the use. The lifter is tired and sweaty,
  has one hand free, keeps the phone on a bench or in a pocket, and looks at it for a few
  seconds at a time. There is often no signal, so the app must work fully offline.
- **At home**, less often: getting next week's plan, reading history, updating the profile.
  The lifter is calm, online and has time to read.
- Today there is one lifter (the developer). Soon there will be several people, each with
  their own profile and history.

What the app is judged on: **taps to log a set.** A set that went to plan takes one tap.
When a fast design and a pretty one conflict, the fast one wins.

What the app must never do:
- Suggest, change or judge training. That is the coach's job.
- Gamify: no streaks, badges, points, confetti or motivational copy.
- Treat a skipped session as a failure. An unlogged session is just unlogged.
- Show a coach's caution as an alarm badge. A caution is the coach's own words plus what to
  do ("stop if the elbow complains; switch to the cable version"). A red warning badge made
  a dreaded exercise easier to skip without saying so.
- Ask for anything it can work out itself. Picking from a list is fine. An empty form is
  not.
- Lose a logged set or a typed note, ever.

Words the UI should use:
- **Week**: a numbered training cycle ("Week 7"), not a calendar week.
- **Phase**: a short label for the week's intent ("build", "ease").
- **Session**: one gym visit ("Push A"). Not tied to a weekday: Session 3 can happen on any
  day.
- **Exercise**: one movement in a session, with its targets.
- **Movement**: an entry in the catalogue of 72 (for example, Lat Pulldown). Each has a
  name, a muscle group, how to spot the machine, form cues, a video link and a small
  diagram.
- **Target**: what the coach asked for. **Set**: what was actually done (weight × reps).
- **Equipment**: how the movement is loaded (dumbbell, machine, barbell and so on). It
  decides what the weight number means.
- **Difficulty**: how the exercise felt (easy, moderate, hard).
- **Coach notes**: the coach's explanation of the week ("Lat pulldown goes up a step: you
  beat 12 reps on every set").
- **Log**: the record of the week that goes back to the coach.

## 2. Screens

The names, grouping and navigation are all open. Each entry says what the screen has to
do, not how it looks.

### 2a. Screens the app has today

**1. This week (home)**
- Opens on the first session not yet finished, whatever day it is. If every session is
  done, it opens on the last one.
- Shows the week number and phase, every session in the week and which are done, the
  coach's notes, and the chosen session's exercises. Each exercise shows its targets and
  progress ("2 of 3 sets").
- A clear "session done" state.
- Actions: open an exercise to log it, switch session, hand back the week's log.
- Empty state: no plan yet, and how to get one.

**2. Exercise logging.** The core screen; nearly all the time in the gym is spent here.
One exercise at a time. The lifter can go to the next or previous exercise without
returning to the list. It shows:
- the movement's name, muscle group and diagram (to recognise the machine)
- the target ("3 × 10-12 @ 45 kg, rest 90 s"), and the coach's note for this exercise if
  there is one
- the equipment in use, with a choice where the movement can be done on more than one kind
  (22 of the 72 can)
- the range-of-motion version, where a movement has more than one (Dip: upright for
  triceps, leaning for chest)
- the sets logged so far; tapping one corrects it or removes it
- the current set: weight and reps, filled in from the target, and a "log set" action
- adding an extra set
- a difficulty rating (today the choices are easy, moderate, hard and couldn't complete),
  and marking the exercise done even with no sets logged
- a free-text note
- on request: how to spot the machine, form cues, and a video link that opens outside the
  app

**3. Hand back the log (export)**
- Reachable any time; a half-finished week is fine.
- Shows a summary ("23 exercises across 4 sessions"), then copy to clipboard or share as a
  file.
- Blocked when nothing has been logged yet.
- Blocked when an exercise has sets but no difficulty rating. It names those exercises and
  jumps to the first one.
- Error state: couldn't export, nothing was lost, try again.

**4. Import a plan**
- Paste from the clipboard, open a .json file, or paste into a text box. The plan is
  checked as soon as it's pasted.
- **Valid:** a preview before anything changes: week, phase, date, and each session with
  its number of exercises. If that week already exists, a warning that its plan will be
  replaced and its logged sets kept.
- **Invalid:** says whose fault it is. Either the paste is broken (maybe cut short), or the
  plan itself is wrong. If the plan is wrong, it lists each wrong field and what's wrong
  with it: up to 8, then "and 5 more".
- Help: what a plan should look like.
- After importing, the lifter lands on This week.

**5. History**
- Past weeks, newest first. Each shows its phase, sessions trained out of planned, and sets
  logged.
- Opening a week shows the coach's notes and every session's exercises, with what was
  logged ("45×12 45×11 45×10") or "not logged".
- Make a past week active again, to fill in a missed session. The switch must be visibly
  confirmed.
- Delete a week, behind a confirmation that says exactly what will be lost.

**6. Recovery screen**
- If the app hits an error: what broke, and a try-again action.

### 2b. Screens it will have (agreed, not built)

**7. Request next week's plan.** This becomes the main way plans arrive; pasting stays as
a fallback. The plan is built on a server and takes minutes, so the screen needs these
states:
- ready to request
- working (the lifter can leave the app and come back)
- ready to review: the new week and the coach's notes on what changed and why, shown
  before it replaces anything
- failed, with retry and nothing lost

A week that already has logged sets keeps them when it is replaced.

**8. Log sync.** The week's log goes to the server instead of being exported by hand.
- Logging stays fully offline in the gym, and the log uploads when there's a connection.
- The lifter can see whether the latest sets have reached the server.
- Automatic upload or a button: not decided.

**9. Profile.** The person the coach plans for:
- height, and bodyweight. Bodyweight changes, so each entry is dated and entering a new one
  now and then must be easy.
- training experience
- up to three goals (for example strength, muscle, fat loss)
- schedule: sessions per week, the split (push / pull / legs), and a time budget per session
  in minutes, exercises and sets. The budget can differ by day (a longer Saturday).
- Every change is dated, because "what was true in week 5" matters.

**10. Constraints: "what's shaping my training."** The most important new screen. The
lifter should never have to open a file to find out why a session is light. It may be the
same screen as the profile. It holds:
- **Issues** (pain or injury). Each has what and where, when it was reported (date and
  week), which movements it affects, how the coach handles it (lighter loads, or avoid),
  and the written condition for it to clear ("two sessions in a row pain-free at the target
  reps"). The lifter can add, edit and clear issues. Cleared issues are kept, with when and
  why they cleared.
- **Holds**: standing instructions such as "no load increases while travelling". Each has
  its scope, when it was set, when it ends and when to review it.
- **Excluded movements**: never prescribed, with the reason and what's prescribed instead.
- **Away**: "away until 14 Oct".
- **Taken out for pain**: movements removed from the plan, and when each is due back.

**11. Add or swap an exercise mid-session.** For when a machine is busy or the lifter did
something extra.
- Pick a movement from the catalogue: search, or filter by muscle group.
- It arrives filled in with the lifter's own last numbers for that movement, or blank if
  they've never done it.
- It's marked as unplanned, so it's never mistaken for something the coach asked for.
- A swap records "did this instead of that".

**12. Session note.** A note on the whole session ("gym was packed, did legs in a different
order"), the lifter's reply to the coach's notes.

**13. "Couldn't complete" as its own answer.** It moves out of the difficulty scale: how an
exercise felt (easy, moderate, hard) and whether it got finished become two separate
answers.

**14. First run and onboarding.** A new install is empty. A few questions (goals, schedule,
experience, bodyweight) set up the profile, then the first plan is requested. No sign-in
for now: one person per phone.

### 2c. Could have (ideas from the project's notes, none decided)
- **Backup exercises**: the plan names an alternative for each exercise, for when the
  machine is taken.
- **Movement history**: every session of one movement, with its loads and notes.
- **After-session debrief**: a short conversation with the coach instead of a notes box.
- **Live swap**: ask the coach mid-session what to do instead (needs signal).
- **Out of time**: "15 minutes left, what should I drop?"
- **Constraints in words**: tell the coach about a new pain in a sentence instead of a form.
- **kg or lb** as a display setting.

## 3. Features and rules

**Logging**
- Every set starts filled in with the target, so a set done as planned is one tap.
- A rep range fills in its top number ("10-12" gives 12).
- If a set is logged with a different weight or reps from the plan, the remaining sets are
  refilled with what was just done. The coach's target stays visible next to it.
- Once a set is logged, the next set is the one being entered. Staying on the set just
  logged is how sets get logged twice.
- Sets can be added beyond the plan, corrected afterwards, or removed.
- Exercises can be done in any order, because machines get busy. The app records the order
  they were actually done in, without asking.
- A difficulty rating tapped by mistake can be cleared.
- Finishing a session doesn't move the screen on to the next one. The lifter moves on when
  ready.
- Everything saves the moment it's entered. There's no save button, and closing the app or
  locking the phone loses nothing.
- Typing numbers on the on-screen keyboard mid-set was slow, and the keyboard covered the
  field being edited. Weight and reps are set without the keyboard.

**Weights and equipment**
- **Only real weights.** Each kind of equipment has the weights that actually exist, and
  the steps are uneven. Dumbbells: 2.5, 3, 5, 7.5, 10, 12.5, 15, 17.5, 20, then every 5.
  Machines: every 5. Weight added to bodyweight: every 2.5. The lifter can never pick a
  weight between two that exist.
- **What the number means depends on the equipment, and the screen must always make it
  clear:**
  - dumbbell: one dumbbell, not the pair
  - weight-stack machine: where the pin is set
  - plate-loaded machine: every plate on both sides, added up
  - barbell: the plates only, not the bar (0 means the empty bar)
  - Smith machine: the plates only (0 is a real value)
  - EZ bar: the bar plus the plates
  - bodyweight: the weight added (0 means bodyweight alone)
  - cardio: no weight
- **Assisted machines work backwards.** The number is how much help the machine gives, so
  a lower number means stronger. Assisted pull-up from 50 kg of assist to 45 kg is
  progress.
- Timed exercises (plank 45 s, treadmill 20 min) are measured in time, not reps.
- Switching equipment mid-session ("the dumbbells were taken, so I used the cable") changes
  the weights on offer, and the switch is recorded. It's information, not an error.

**Finishing and handing back**
- An exercise is done when all its planned sets are logged, or when it's marked done. A
  session is done when all its exercises are.
- A skipped session stays empty and is left out of the log. Empty means "didn't go", not
  "went and did nothing".
- The log can't be handed back while any exercise has sets but no difficulty rating,
  because next week is planned from that rating.

**History**
- For every past week, what was planned and what was done, side by side.
- Any week can be made active again, or deleted.

**Accessibility**
- Works at 200% system font size.
- Touch targets are at least 48 dp.
- Light and dark, following the phone's setting.
- Respects the phone's reduced-motion setting.
- Readable at arm's length under bright gym lights.

## 4. Sample content for mockups (invented)

**Week 7 · build · generated 28 Sep.** Six sessions: Push A, Pull A, Legs A, Push B,
Pull B, Legs B.

**Coach notes:** "Lat pulldown goes up a step: you beat 12 reps on every set last week.
Romanian deadlift stays at 40 while the lower back settles. Lateral raises move from 5 to
7.5 kg dumbbells."

**Pull A:**
- Lat Pulldown: machine, 3 × 10-12 @ 45 kg, rest 90 s
- Seated Cable Row: machine, 3 × 10-12 @ 40 kg, rest 90 s
- Assisted Pull-up: assisted machine, 3 × 6-8 @ 50 kg assist, rest 120 s
- Face Pull: machine, 3 × 12-15 @ 15 kg, rest 60 s
- Hammer Curl: dumbbells, 3 × 10-12 @ 10 kg each, rest 60 s
- Plank: bodyweight, 3 × 45 s

**Mid-session:** Lat Pulldown done (45×12, 45×11, 45×10, rated moderate). Seated Cable Row
on set 2 of 3.

**Constraints:**
- **Issue:** lower back, tight after deadlifts. Reported week 5. Affects Romanian Deadlift,
  Back Extension and Bent-Over Row. Handling: light loads only. Clears when: two sessions
  in a row pain-free at the target reps.
- **Hold:** no load increases while travelling. Set week 6; ends when back home; review
  after week 8.
- **Excluded:** Barbell Back Squat (no spotter). Smith Machine Squat instead.

**Profile:** 178 cm; 84 kg (logged 21 Sep); about a year of training. Goals: strength,
muscle, fat loss. Six sessions a week, push/pull/legs twice. Weekday sessions 60 min,
Saturday 90 min.

## Visual direction
- Open. There is no visual language to keep; propose one.
- What is fixed is how the app is used (a glance, one hand, offline, between sets) and the
  rules above.
