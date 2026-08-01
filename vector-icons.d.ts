/**
 * Types for the one `react-native-vector-icons` entry point this app uses.
 *
 * The library ships Flow types, not TypeScript ones. `@types/react-native-vector-icons`
 * exists but is pinned at 6.4.18 against a 10.3.0 library — four majors behind, and
 * `getImageSourceSync` (the whole reason the dependency is here) postdates it. A stale
 * declaration that compiles is worse than none: it would type-check calls against an
 * API that is not the installed one.
 *
 * So this declares exactly what is imported and nothing else. If a second icon set or
 * a second method is ever needed, add it here deliberately rather than widening this
 * to `any`.
 */
declare module 'react-native-vector-icons/MaterialIcons' {
  import type { ImageSourcePropType } from 'react-native';

  const MaterialIcons: {
    /**
     * Rasterises a glyph out of the bundled icon font into an image source.
     *
     * Synchronous and blocking, cached after the first call per (name, size, colour) —
     * which is why `navigation/tabs.tsx` calls it once at module scope.
     */
    getImageSourceSync(
      name: string,
      size?: number,
      color?: string,
    ): ImageSourcePropType;
  };

  export default MaterialIcons;
}
