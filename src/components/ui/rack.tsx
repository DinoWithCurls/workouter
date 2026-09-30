import { View, type ViewProps } from 'react-native';

/**
 * A Rack surface: flat fill, thick ink outline, hard offset shadow.
 *
 * The shadow is a sibling View, not `shadowOffset`/`elevation`: both native shadow
 * APIs blur (Android's cannot be turned off), and a blurred shadow reads as glass. A
 * solid offset rectangle gives the same hard edge on both platforms and can be
 * coloured from the palette.
 *
 * Border width is the arbitrary value `border-[3px]` rather than the `border-ink`
 * key in `tailwind.config.js`, which collides with the `ink` colour name, so what
 * `border-chip border-ink` yields would depend on rule order.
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
          // Decorative, and directly behind content a screen reader is about to read.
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
