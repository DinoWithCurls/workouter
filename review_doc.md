# Review queue

Open items only. Original numbering kept in brackets so older notes still map.
Closed items are listed at the bottom, one line each.

## Blocked — needs a build (⛔ no Android EAS builds until 1 Aug)

- **Leaving Expo, step one.** `refactor/drop-haptics-and-router` removes
  `expo-haptics` outright and swaps `expo-router` for React Navigation with a native
  `react-native-bottom-tabs` bar. Lint, `tsc` and 176 tests are green, but **none of
  it has run on a device**: both halves are native changes, so Metro over the dev
  client cannot verify them. Needs a prebuild and a fresh EAS build once the quota
  resets.

> ⚠ Everything merged since PR #11 (that's #13 hero-card split and #14 font scaling)
> is **not on your phone**. It runs on the emulator over Metro, which is how it's
> being verified.

## Ready to do — no build needed, pure JS on the dev client

- **More component tests.** The harness now reaches any component (`test-utils.tsx`),
  and `hero-card`, `rung-ladder` and the sheet's mounting rule use it. Untested
  still: `dialog`, `day-selector`, `receipt`, `pill`, `error-boundary`. Not urgent —
  worth doing as each is next touched rather than as a sweep.

## Needs you before I can start

- **[gen 9] State management.** Plain context today (`store.tsx` 240 lines, `log.ts`
  254). Never actually argued. Judge it on the returns rubric, not on principle.

## The actual goal

- **[gen 11] The AI connection**, and what to offload to it. You want the *teaching*
  half — `docs/ai-connection.md` is a design doc, not a walkthrough. Your rulings
  stand: step 0 is the plan creator, written at home ([gen 15]), and connectivity is
  not an architectural fork ([gen 14]).

---

**Closed:** dialog 1 (the component was already simple; the export dialog's call
site decided its three states three times, now once) · gen 13 (README rewritten — it still described Material 3, the accordion
and four deleted files) · gen 10 (harness reaches components needing providers;
ladder + sheet-mounting tested) · gen 8 (sheet opens without mounting the whole day) · gen 2 (ladder track
derives from `fontScale`, two boxes sized from the screen; the dialog's `maxWidth`
stays and now says why) · hero-card 1 (split, PR #13) · sheet 1 (gorhom, PR #11) · error-boundary 1
(PR #13) · gen 3 (font scaling, PR #14) · gen 4 (hitSlop, PR #13) · gen 5 (Court
track slot, PR #13) · gen 6 (gorhom, PR #11) · gen 7 (bounce gone with it —
`SHEET_MOTION` is 200ms `Easing.out(cubic)`) · gen 1b (haptics answered) · gen 12 (you
were right about `react-native-bottom-tabs`; `decisions.md:30` now says so) · gen 14,
gen 15 (your rulings) · hero-card 2 (dropped 2026-07-31 — he wants to live with the
updated card on the phone first) · palette ruling (`done → bg-ink` stands; he hit the
vanishing-segment bug himself on a pre-#13 build).
