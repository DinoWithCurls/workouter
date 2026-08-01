# Review queue

Open items only. Original numbering kept in brackets so older notes still map.
Closed items are listed at the bottom, one line each.

## Known issues — logged, not scheduled

- **Tab transition flicker.** Changing screens shows a frame of default white between
  page colours. Almost certainly `NavigationContainer`'s default theme, whose
  background is hardcoded white and was never given one derived from the colourway.
  Pure JS, no build needed to fix. **Deliberately not being worked on** — reported
  2026-08-01, rides the next weekend merge, and only when he says so.

## Ready to do — no build needed, pure JS on the dev client

- **More component tests.** The harness reaches any component (`test-utils.tsx`), and
  `hero-card`, `rung-ladder` and the sheet's mounting rule use it. Untested still:
  `dialog`, `day-selector`, `receipt`, `pill`, `error-boundary`. Not urgent — worth
  doing as each is next touched rather than as a sweep.

## Needs you before I can start

- **[gen 9] State management.** Plain context today (`store.tsx` 240 lines, `log.ts`
  254). Never actually argued. Judge it on the returns rubric, not on principle.

## The actual goal

- **[gen 11] The AI connection**, and what to offload to it. You want the *teaching*
  half — `docs/ai-connection.md` is a design doc, not a walkthrough. Your rulings
  stand: step 0 is the plan creator, written at home ([gen 15]), and connectivity is
  not an architectural fork ([gen 14]).

---

**Workflow:** work merges to `dev` through the week; `main` takes one merge and one EAS
build at the weekend. Fixes queue here against the next build rather than triggering
one.

---

**Closed:** leaving Expo step one (PR #17 — `expo-haptics` removed, `expo-router` →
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
