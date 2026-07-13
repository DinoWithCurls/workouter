# Progress

What exists, what it cost, and what's known to be wrong. `PLAN.md` covers what's
next; `CONTEXT.md` is the vocabulary.

Started and largely built on **13 July 2026**, against Expo SDK 57 / RN 0.86.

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

**53 tests**, over the things that carry risk: schema validation, the weekday
mapping, the prefill/re-baseline rule, and log export. Not over the UI.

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

Ordered by how much it hurts. All of it is expanded in `PLAN.md`.

1. **One person's body is in the schema.** `kneeCaution` / `kneePain` /
   `kneeSensitive`, 31 usages. A bad shoulder has nowhere to go.
2. **`targetReps` is a string** holding `"12-15"`, `"20s"` and `"20min"`, and a
   logged set's `reps` is a number that silently means seconds for a plank. The
   model cannot honestly represent a plank.
3. **The Person's profile lives in the skill, not the app.** Using this as
   someone else means editing `SKILL.md`. This — not any missing feature — is the
   real barrier to a second user.
4. **`dayNumber` conflates Session with calendar day.** Every scheduling bug so
   far came from that seam.
5. **The app has two names** — `GymTracker` and `workouter` — including in its
   storage keys.
6. **The movement library is copied in four places** (app, source-of-truth JSON,
   the skill zip, and the installed skill at `~/.claude/skills/`). One edit means
   four updates, and I have already missed one of them once. Collapse it.
7. **Diagrams are crude.** Three were redrawn after review; the rest are legible
   but rough. They're a secondary aid behind a drawer, so this is low stakes.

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
