/**
 * Types for the one `react-native-vector-icons` entry point this app uses. The
 * library ships Flow types, and `@types/react-native-vector-icons` is four majors
 * behind and predates `getImageSourceSync`, so this declares exactly what is
 * imported. Add to it deliberately rather than widening to `any`.
 */
declare module 'react-native-vector-icons/MaterialIcons' {
  import type { ImageSourcePropType } from 'react-native';

  const MaterialIcons: {
    /**
     * Rasterises a glyph from the bundled icon font into an image source.
     * Synchronous and blocking, cached per (name, size, colour), so
     * `navigation/tabs.tsx` calls it once at module scope.
     */
    getImageSourceSync(
      name: string,
      size?: number,
      color?: string,
    ): ImageSourcePropType;
  };

  export default MaterialIcons;
}
