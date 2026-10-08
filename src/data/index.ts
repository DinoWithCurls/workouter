/**
 * The one place the app reads its reference data: the gym profile (implements and
 * the load ladder each can express) and the movement library (patterns, ROM
 * variants, cues). Both are bundled JSON. Nothing outside this directory imports
 * `gym-profile` or `movement-library` directly, so the data source can change
 * without touching consumers.
 *
 * Caveat if the data ever becomes async: `src/schema/index.ts` uses `PATTERN_IDS`
 * and `IMPLEMENT_IDS` at module scope to build `z.enum(...)` and a `.refine()`, so
 * those two must be available synchronously at load. Everything else here is
 * called during render and could be fed from a cache or a fetch.
 */

export {
  IMPLEMENT_IDS,
  defaultImplementFor,
  getImplement,
  implementsFor,
  isLoaded,
  nextRung,
  prevRung,
  snapToRung,
  type ImplementId,
} from './gym-profile';

export {
  MOVEMENT_LIBRARY,
  PATTERN_IDS,
  defaultRomVariantFor,
  getPattern,
  romVariantsFor,
  type MovementPattern,
} from './movement-library';
