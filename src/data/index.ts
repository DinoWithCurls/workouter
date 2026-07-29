/**
 * The one place the app reads its reference data.
 *
 * Two things live behind this: the **gym profile** (implements, and the load ladder
 * each one can actually express) and the **movement library** (patterns, their ROM
 * variants and cues). Both are bundled JSON today. Nothing outside this directory
 * should import `gym-profile` or `movement-library` directly — importing through
 * here is what makes "where does this data come from" a question with one answer.
 *
 * **Why the seam exists, given the answer is currently "it's compiled in".**
 * Moving this data server-side was considered and declined on 2026-07-29
 * (`docs/decisions.md`): it would trade a manual sync step for a network dependency
 * on the two things the app cannot render a single screen without. But that
 * decision has a stated trigger for revisiting, and the seam is what makes
 * revisiting cheap — a change of implementation here rather than a sweep through
 * every consumer. It is also what let the state-management and component-testing
 * questions be answered now instead of after the AI work, because the answers stop
 * depending on whether these reads are synchronous.
 *
 * ---
 *
 * **The one thing that could not survive going async**, and the reason it is worth
 * knowing about before anyone tries:
 *
 * `src/schema/index.ts` uses `PATTERN_IDS` and `IMPLEMENT_IDS` at *module scope*, to
 * build `z.enum(...)` and a `.refine()` — the schema's shape is decided when the
 * module loads, before any React code runs. Every other export here is called during
 * render and could be fed from a cache, a fetch, or anything else. Those two cannot,
 * not without the schema becoming a function of loaded data rather than a constant.
 *
 * So if this data ever does move: everything below the line is an implementation
 * detail, and the id lists are a genuine design problem that needs solving first.
 */

export {
  IMPLEMENT_IDS,
  defaultImplementFor,
  getImplement,
  implementsFor,
  isLoaded,
  nextRung,
  prevRung,
  rungAtOrAbove,
  rungWindow,
  snapToRung,
  type Implement,
  type ImplementId,
  type RungWindow,
} from './gym-profile';

export {
  MOVEMENT_LIBRARY,
  PATTERN_IDS,
  defaultRomVariantFor,
  getPattern,
  isKneeSensitive,
  romVariantsFor,
  type MovementPattern,
  type RomVariant,
} from './movement-library';
