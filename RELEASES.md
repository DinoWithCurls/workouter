# Releases

Shipped work, newest first — one line each. When a planning doc's work lands
here, that doc is deleted. This file plus git history is the record; we don't
keep planning docs around after they're built.

## 2026-07-24
- **Movement library: 42 → 72 patterns.** Full confirmed gym inventory now
  covered; 8 pattern ids renamed/split; per-muscle test floors added
  (incl. `forearms`). (PR #6)
- **CI/CD.** `npm test` gates every PR; an EAS `preview` build auto-fires on
  merge to `main`; `main` is protected (PR-only, force-push blocked). (PR #5)
