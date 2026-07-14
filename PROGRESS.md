# Progress

What exists, what it cost, and what's known to be wrong. `PLAN.md` covers what's
next, `BUGS.md` catalogues what's broken, and `CONTEXT.md` is the vocabulary.

Started and largely built on **13 July 2026**, against Expo SDK 57 / RN 0.86.

---

## 14 July 2026 — the log turned out to be lying

The first real training week produced a log that could not be trusted, and working
out why consumed the day. Three findings, in order of how much they cost.

**The app fabricated a set.** `+ Add set` didn't add a row to fill in — it copied
the previous set and wrote it straight into the log as performed. Removal was
hidden behind a second tap on ✓, which silently stopped being a delete the moment
you touched a stepper, so the natural way to get rid of an unwanted row was exactly
what made it permanent. Week 1's chest-supported row is logged `5, 5, 5, 15` and
**the fourth set never happened.** *(Fixed — `fix/bugs_v1`.)*

**The load basis is unstated, and it is a safety bug.** The plan said `20` for a
plate-loaded row; it was read as per-side, trained at 40 kg of plates. Harmless on
a row. Not harmless on a leg press, with a knee. *(Open — needs the schema batch.)*

**Three documented causes turned out to be invented.** "The lat machine was busy"
(it wasn't — the plan was read as a checklist, not a sequence). "The app renders an
unordered checklist" (it doesn't — `index.tsx` renders an ordered accordion).
"Export destroys history" (it doesn't — `shareLog` writes to an ephemeral cache
file). Each was plausible, each was written down with a file and a line, and none
was ever run. **A stated cause must now name who saw it: the user, or a file and a
line.** This is the most durable thing learned today.

`BRAINSTORM.md` was deleted — its central proposal (loading basis belongs on the
Movement) and its central anecdote were both wrong. `BUGS.md` now holds the
catalogue.

### Branches

- **`fix/bugs_v1`** *(committed, awaiting test)* — the set-removal fix plus the
  React cleanup in `BUGS.md` §7. JS only, so it hot-reloads into the existing dev
  client. **Merge after testing on the phone.**
- **schema batch** *(not started)* — load basis, effort units, exercise order,
  effective load, `schemaVersion`. Breaks the Plan/Log contract, so the app and the
  skill ship in one PR. **Blocked on gym equipment data for 14 of the 27
  movements** — do not guess it.
- **size** *(not started)* — the APK is ~100 MB. See `BUGS.md` §8. Native config,
  so it invalidates the dev client and must be built to verify.
- **AI** *(not started)* — clipboard + Groq, one rendered document, two exits.
  Comes after the schema, because the document *is* the contract.

---

## What's built

**The loop works end to end.** Ask Claude for a plan → paste the JSON into the
app → log sets in the gym → export the log → paste it back to Claude. That's the
whole product, and it runs on a real phone.

- **Import** — paste or pick a `.json`. Validated with zod *before* it's
  accepted; a bad plan names the offending field path and changes nothing. Copes
  with the ```` ```json ```` fence and stray prose, because copying the whole
  code block from Claude is the obvious thing to do.
- **This Week** — Sessions across the top, exercise cards below. Cards collapse
  to name + targets; tapping expands in place (never a separate screen — that's
  taps between sets).
- **Logging** — set rows pre-fill from the plan's target, so a set that went as
  planned is **one tap**. Log a set at a different weight and the remaining rows
  re-baseline to what you *actually* lifted; the target stays visible as a
  reference. Everything auto-saves; there's no save button and closing the app
  loses nothing.
- **Export** — copy to clipboard or share a file. Partial weeks are fine. Skipped
  days are omitted rather than sent empty.
- **History** — past weeks, plan next to what was logged. Read-only, plus delete.
- **27 movement diagrams**, hand-authored SVG, themable, bundled — no network.
- **Form cues** on every movement, including "not that variant" warnings the
  YouTube *search* links can't reliably give.
- **Material 3**, seeded from cobalt `#2563EB`, following the system theme.

**57 tests**, over the things that carry risk: schema validation, the weekday
mapping, the prefill/re-baseline rule, log export, and (since 14 July) the rule
that an added row is *not* a logged set until you commit it. Not over the UI —
which is why three separate claims about how the UI behaved turned out to be
fiction.

---

## Decisions worth remembering

**The app is deliberately stupid.** All progression logic lives in the Claude
skill. The app displays and records; it never decides. Every feature request
should be checked against that line first.

**Fast logging beats everything.** Where a visual choice and a fast-logging
choice conflicted, fast-logging won. That's why set rows pre-fill, why the
diagram and cues sit behind a collapsed drawer, and why the number entry is
steppers rather than a keyboard (the soft keyboard covers the very rows you're
editing).

**Days come from the real calendar,** not a counter you advance. Wednesday opens
Session 3. Skipping Tuesday doesn't slide the week — Session 2 just stays
unlogged, which is true, and the skill knows how to read that.

**Native tabs, hand-rolled everything else.** `NativeTabs` renders the real
Material bottom nav on Android, which beats any approximation. But `Alert.alert`
was replaced with an in-app MD3 dialog: the platform alert ignores the app's
palette, shape and type, so the one moment the app asked you to confirm something
irreversible was the one moment it stopped looking like the app.

**No font dependency.** Android's system font *is* Roboto, which is what the MD3
type scale is specified against. That deleted a package and a startup failure
mode.

---

## Known wrong

Headlines only — `BUGS.md` is the full catalogue, with file and line.

1. **A load has no basis.** `20` could be per-side, total plates, or a pin
   setting. This has already been misread once, at double the intended weight.
   The basis belongs to a **gym profile**, not to the Movement — a movement is
   plate-loaded *here* and a pin stack somewhere else. (`BUGS.md` §0a.)
2. **The Log can't say what the Plan asked for**, so every deviation ratchets the
   next plan downward, invisibly. Five of six movements on week 1 day 2 were
   trained at a load other than the one prescribed; none is recorded as a
   deviation. (`BUGS.md` §0e.)
3. **Order is load-bearing and nothing in the loop treats it that way.** The coach
   has no ordering rule, the app can't explain the order it shows, and the Log
   can't record the order trained. (`BUGS.md` §0b.)
4. **`assisted_pullup` stores the wrong number.** The field holds *assistance*,
   which must go **down** as you get stronger — while the progression rule pushes
   it up. Fires the first time day 5 is trained. (`BUGS.md` §0d.)
5. **`targetReps` is a string** holding `"12-15"`, `"20s"` and `"20min"`, and a
   logged set's `reps` is a number that silently means seconds for a plank.
6. **One person's body is in the schema.** `kneeCaution` / `kneePain` /
   `kneeSensitive`. A bad shoulder has nowhere to go.
7. **The Person's profile lives in the skill, not the app.** Using this as someone
   else means editing `SKILL.md`. This — not any missing feature — is the real
   barrier to a second user.
8. **`dayNumber` conflates Session with calendar day.**
9. **The app has two names** — `GymTracker` and `workouter` — including in its
   storage keys.
10. **The movement library is copied twice** — `src/data/movement-library.json`
    and the skill's `references/movement-library.json`. Diffed 14 July: currently
    **identical**, which is luck, not a mechanism. (An earlier claim of "four
    places, one already missed" was never verified and appears to be overstated.)
11. **The APK is ~100 MB**, and it is a delivery problem, not a code one.
    (`BUGS.md` §8.)
12. **Diagrams are crude.** Secondary aid behind a drawer, so low stakes.

---

## Build and release notes

- **Expo Go will not work.** It supports SDK 54; this is SDK 57. A development
  build is required.
- **EAS builds from git, not your working tree.** An uncommitted change is a
  change EAS cannot see. This cost one 27-minute queued build that silently
  compiled the bare template.
- **The lockfile must resolve on Linux.** Generated on macOS it omits
  `@emnapi/*`, which Linux needs via the wasm fallback, and `npm ci` on EAS then
  refuses to install. Regenerate with
  `npm install --os=linux --cpu=x64 --include=optional`.
- **For gym use, build the `preview` profile** — the JS is bundled into the APK,
  so it runs standalone with no Metro server and no signal:
  `eas build --profile preview --platform android`. The development build we use
  for iteration fetches its JS from a laptop, which is useless in a gym.
- **There is no emulator.** Verification is the **dev client on a physical phone**
  plus `npx expo start`. A JS-only change hot-reloads into it and needs no rebuild
  — which is why JS-only work is kept on its own branch, and why anything touching
  native config or dependencies has to be branched separately: it invalidates the
  dev client and blocks testing.
- **`assembleRelease` locally will not shrink the APK.** The `preview` profile
  *is* the release build. The size is delivery config — see `BUGS.md` §8.
