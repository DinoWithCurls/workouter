# Releases

Shipped work, newest first — one line each. When a planning doc's work lands
here, that doc is deleted. This file plus git history is the record; we don't
keep planning docs around after they're built.

## 2026-07-26
- **Implement swaps are recordable.** Four mappings widened
  (`overhead_triceps_extension`, `preacher_curl`, `calf_raise` → dumbbell;
  `seated_chest_press` → plate-loaded), and the basis label (`KG / DUMBBELL`,
  `KG (TOTAL PLATES)`) now shows even when there is only one implement — it was
  hidden exactly where it was needed most. Week 2 lost three exercises to this.
  (PR #8)
- **The 3kg dumbbell rung.** This gym has one odd 3kg pair; without it,
  `snapToRung` silently recorded a 3kg lift as 2.5. (PR #7)
- **Library rollout completed** — 42 → 72 patterns installed, skill re-synced, and
  the §9 `SKILL.md` replacement pasted in. `library-research.md` and
  `library-expansion-plan.md` are deleted with this line: the research is in the
  library, the plan's §9 is in `SKILL.md`, and git holds the rest.

## 2026-07-25
- **Base cleanup.** Docs purged (~1,080 stale lines; `PLAN`/`PROGRESS`/`BUGS`
  replaced by this file + `docs/known-issues.md`); `README` de-staled to match the
  code; declared deps 31 → 22 and the scaffold web target removed; `expo-file-system`
  declared (it was imported but undeclared, riding on Expo's hoisting).
- **Set-editing rules extracted** from `exercise-card.tsx` to
  `store/set-editing.ts`, with 17 tests where there were none (98 → 115).
- **`docs/decisions.md` added** — durable record of choices, exempt from the
  delete-the-doc rule below.

## 2026-07-24
- **Movement library: 42 → 72 patterns.** Full confirmed gym inventory now
  covered; 8 pattern ids renamed/split; per-muscle test floors added
  (incl. `forearms`). (PR #6)
- **CI/CD.** `npm test` gates every PR; an EAS `preview` build auto-fires on
  merge to `main`; `main` is protected (PR-only, force-push blocked). (PR #5)
