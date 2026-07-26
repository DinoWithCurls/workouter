---
description: Draft a PR message for workouter from the branch diff
---

Draft a PR message for this repo (`workouter`). Output it **inline in chat** —
do not write it to a file unless asked.

## Context

Single repo, no submodules, no PR template. `main` is protected: PRs are opened in
the GitHub web UI, not via `gh` (two-account laptop). CI runs `npm test` only —
never a build — so a green CI does not mean the app builds.

## Steps

1. **Confirm the base branch.** Default to `main`, but say so rather than assuming
   silently. If the branch was cut from something else, ask.
2. **Read the diff**, don't guess at it:
   - `git log --oneline <base>..HEAD`
   - `git diff <base>...HEAD --stat`
   - then actually read the interesting hunks — commit subjects here are often
     auto-generated and describe the change less accurately than the code does.
3. **Verify before claiming.** Run `npx jest` and `npx tsc --noEmit` and report the
   real numbers. Never write "tests pass" from memory or from an earlier run in the
   session.
4. **Write the message** using the shape below.

## Shape

- **Title** — what changed and why it exists, not a commit-log summary.
- **Intro** — 2-3 sentences. Include the net +/- line count when it's meaningful.
- **What changed** — one section per logical change, not per commit. Explain the
  reasoning, not just the mechanics.
- **What was deliberately left out** — required whenever something obvious is
  missing. Say why. Pre-existing failures (e.g. `npm run lint` on `main`) belong
  here so they aren't mistaken for regressions.
- **Testing** — real test counts, plus device smoke-test details if a build was
  installed. Say explicitly when something was verified only by tests and not on a
  device.
- **After merge** — follow-up steps this PR unblocks, if any.

## Rules

- **No Claude attribution** anywhere in the message.
- **Findings belong in the PR.** If the work turned up something surprising — a
  documented bug that was already fixed, a doc that contradicts the code, a silent
  data loss — that is the most valuable part of the message. Lead with it.
- **Flag behaviour changes loudly**, especially in `src/data/*.json`. That data is
  canonical and mirrored to the Claude skill by `npm run sync-skill-data`; a change
  there is not just an app change and may need a rebuild + skill re-upload before
  it is really live.
- Don't pad. He doesn't read long docs and assumes they're janky — keep it sharp.
