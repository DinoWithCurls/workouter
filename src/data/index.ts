import type { Library } from '@/api/schema';

import { holdGymProfile } from './gym-profile';
import { holdMovements } from './movement-library';

/**
 * The one place the app reads its reference data: the gym profile (implements and
 * the load ladder each can express) and the movement library (patterns, ROM
 * variants, cues). Both come from the server's library, which the app holds in
 * memory: `setLibrary` is called with it before any screen renders, and again
 * whenever the server's copy changes. Nothing outside this directory imports
 * `gym-profile` or `movement-library` directly, so where the data comes from can
 * change without touching consumers.
 *
 * Until the first `setLibrary` the library is empty. `src/schema/index.ts` checks
 * ids against the current library when it parses, not when it loads.
 */
export function setLibrary(lib: Library) {
  holdGymProfile(lib);
  holdMovements(lib);
}

export {
  defaultImplementFor,
  getImplement,
  implementIds,
  implementsFor,
  isLoaded,
  nextRung,
  prevRung,
  snapToRung,
  type ImplementId,
} from './gym-profile';

export {
  defaultRomVariantFor,
  getPattern,
  movementLibrary,
  patternIds,
  romVariantsFor,
  type MovementPattern,
} from './movement-library';
