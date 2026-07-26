import { View, type ViewProps } from 'react-native';

/**
 * A Rack surface: flat fill, thick ink outline, hard offset shadow.
 *
 * The shadow is a **sibling View**, not `shadowOffset`/`elevation`. Both native
 * shadow APIs blur, and Android's `elevation` gives no way to turn the blur off
 * — a blurred shadow reads as glass, which is the previous design language
 * ("Tide") we deliberately left. Drawing the shadow as a solid offset rectangle
 * is the only way to get the same hard edge on both platforms, and it is also
 * the only way it can be *coloured from the palette* rather than by an opacity
 * over black.
 *
 * Border width is written as an arbitrary value (`border-[3px]`) rather than the
 * `border-ink` key in `tailwind.config.js`, because that key collides with the
 * `ink` colour name: `border-ink` means both "3px" and "ink-coloured", and which
 * one you get from `border-chip border-ink` depends on rule order. Splitting
 * width and colour keeps it unambiguous.
 */
export function RackPanel({
  children,
  className = '',
  offset = 4,
  radius = 'rounded-card',
  ...rest
}: ViewProps & {
  /** How far the hard shadow sits down-right, in dp. 0 removes it. */
  offset?: number;
  /** Must match the panel's own corner, or the shadow peeks at the corners. */
  radius?: string;
}) {
  return (
    <View className="relative" {...rest}>
      {offset > 0 ? (
        <View
          // Purely decorative, and directly behind content a screen reader is
          // about to read out.
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className={`absolute inset-0 bg-ink ${radius}`}
          style={{ transform: [{ translateX: offset }, { translateY: offset }] }}
        />
      ) : null}

      <View className={`border-[3px] border-ink bg-surface ${radius} ${className}`}>
        {children}
      </View>
    </View>
  );
}
