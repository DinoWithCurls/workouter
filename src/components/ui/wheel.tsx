import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, withTiming } from 'react-native-reanimated';

import { useLook } from '@/theme/look';

export type WheelDirection = 'up' | 'down' | null;

const EASE = Easing.out(Easing.ease);

/** The new value slides in from the side it moved toward. */
const fromAbove = () => {
  'worklet';
  return {
    initialValues: { opacity: 0.2, transform: [{ translateY: -22 }] },
    animations: {
      opacity: withTiming(1, { duration: 180, easing: EASE }),
      transform: [{ translateY: withTiming(0, { duration: 180, easing: EASE }) }],
    },
  };
};
const fromBelow = () => {
  'worklet';
  return {
    initialValues: { opacity: 0.2, transform: [{ translateY: 22 }] },
    animations: {
      opacity: withTiming(1, { duration: 180, easing: EASE }),
      transform: [{ translateY: withTiming(0, { duration: 180, easing: EASE }) }],
    },
  };
};

/**
 * One wheel on Logging: the value large in the middle, the next value above and
 * the previous below, each a tap. Only values the rules offer appear; where there
 * is nothing below, the lower button is empty.
 *
 * For a screen reader it is one adjustable control, swiped up and down.
 */
export function Wheel({
  label,
  value,
  unit,
  above,
  below,
  onUp,
  onDown,
  changed = false,
  direction,
  reduceMotion,
}: {
  /** What the wheel sets, for a screen reader: "Weight", "Reps". */
  label: string;
  /** As written: "40", "—". */
  value: string;
  unit: string;
  above: string;
  below: string | null;
  onUp: () => void;
  onDown: () => void;
  /** Drawn in the changed colour: it differs from the plan. */
  changed?: boolean;
  direction: WheelDirection;
  reduceMotion: boolean;
}) {
  const { tokens, size, color, font } = useLook();

  const step = (glyph: string, text: string | null, onPress: () => void, hint: string) => (
    <Pressable
      onPress={text == null ? undefined : onPress}
      disabled={text == null}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      accessibilityLabel={hint}
      style={{ height: size.wheelBtnH, gap: 8 }}
      className="w-full flex-row items-center justify-center">
      {text == null ? null : (
        <>
          <Text style={{ fontSize: 9, color: color('inkFaint') }}>{glyph}</Text>
          <Text
            style={{
              ...font('num', 700, tokens.loadW),
              fontSize: size.wheelNbFs,
              color: color('inkMuted'),
              fontVariant: ['tabular-nums'],
            }}>
            {text}
          </Text>
        </>
      )}
    </Pressable>
  );

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: unit ? `${value} ${unit}` : value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onUp();
        else if (below != null) onDown();
      }}
      style={{
        backgroundColor: color(tokens.wheelBg),
        borderRadius: tokens.rL,
        paddingTop: 2,
        paddingBottom: 4,
        boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}
      className="flex-1 items-center">
      {step('▲', above, onUp, `${label} up to ${above}`)}
      <View style={{ height: size.wheelMidH, gap: 6 }} className="flex-row items-center overflow-hidden">
        <Animated.Text
          key={value}
          entering={reduceMotion || direction == null ? undefined : direction === 'up' ? fromAbove : fromBelow}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={{
            ...font('num', 800, tokens.numW),
            fontSize: size.bigFs,
            lineHeight: Math.round(size.bigFs * 0.9),
            fontVariant: ['tabular-nums'],
            color: color(changed ? 'changed' : 'ink'),
          }}>
          {value}
        </Animated.Text>
        {unit ? (
          <Text
            numberOfLines={1}
            style={{
              ...font('text', 500),
              fontSize: 15,
              color: color('inkMuted'),
              alignSelf: 'flex-end',
              paddingBottom: 14,
            }}>
            {unit}
          </Text>
        ) : null}
      </View>
      {step('▼', below, onDown, `${label} down to ${below}`)}
    </View>
  );
}
