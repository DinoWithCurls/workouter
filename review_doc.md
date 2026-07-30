# Review queue

Open items only. Original numbering kept in brackets so older notes still map.
Closed items are listed at the bottom, one line each.

## Blocked — needs a build (⛔ no Android EAS builds until 1 Aug)

- **[gen 1a] Drop `expo-haptics`?** You enabled on-device haptics; the question was
  whether the app needs to set anything up. It doesn't — but removing the dep is a
  native change, so it can't be tested before the quota resets. 8 references in `src`.

> ⚠ Everything merged since PR #11 (that's #13 hero-card split and #14 font scaling)
> is **not on your phone**. It runs on the emulator over Metro, which is how it's
> being verified.

## Ready to do — no build needed, pure JS on the dev client

- **[gen 13] Clean the docs up.** Text still reads as todo-phase when the work
  shipped. Includes trimming the 68-line header in `ui/type-scale.ts` down to ~12 and
  pointing it at `decisions.md`, and fixing `decisions.md`'s "Newest first" header —
  the file is actually oldest-first.
- **[gen 10] A standard way to test components.** Only `hero-card` and the two
  derivation modules have tests. Three of the four sheet-migration regressions were
  invisible to CI and a component test would have caught the remount.
- **[dialog 1] Could `dialog.tsx` be simpler?** Owed a concrete side-by-side, not an
  assertion.

## Needs you before I can start

- **[hero-card 2] Better use of the card's real estate.** Owed *rendered* previews.
  This has been promised twice and not delivered.
- **[gen 9] State management.** Plain context today (`store.tsx` 240 lines, `log.ts`
  254). Never actually argued. Judge it on the returns rubric, not on principle.

## The actual goal

- **[gen 11] The AI connection**, and what to offload to it. You want the *teaching*
  half — `docs/ai-connection.md` is a design doc, not a walkthrough. Your rulings
  stand: step 0 is the plan creator, written at home ([gen 15]), and connectivity is
  not an architectural fork ([gen 14]).

---

**Closed:** gen 8 (sheet opens without mounting the whole day) · gen 2 (ladder track
derives from `fontScale`, two boxes sized from the screen; the dialog's `maxWidth`
stays and now says why) · hero-card 1 (split, PR #13) · sheet 1 (gorhom, PR #11) · error-boundary 1
(PR #13) · gen 3 (font scaling, PR #14) · gen 4 (hitSlop, PR #13) · gen 5 (Court
track slot, PR #13) · gen 6 (gorhom, PR #11) · gen 7 (bounce gone with it —
`SHEET_MOTION` is 200ms `Easing.out(cubic)`) · gen 1b (haptics answered) · gen 12 (you
were right about `react-native-bottom-tabs`; `decisions.md:30` now says so) · gen 14,
gen 15 (your rulings).
