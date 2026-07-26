# Releases

Shipped work, newest first — one line each. When a planning doc's work lands
here, that doc is deleted. This file plus git history is the record; we don't
keep planning docs around after they're built.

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
