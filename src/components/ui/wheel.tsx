import { useEffect, useRef } from 'react';
import { Pressable, Text, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/ui/themed-text';
import { useLook } from '@/theme/look';

export type WheelDirection = 'up' | 'down' | null;

const EASE = Easing.out(Easing.ease);

/** How far a finger moves for one step: a little more than a ▲/▼ row, so the value keeps pace with the finger. */
export const DRAG_STEP = 48;
/** How far it moves before a touch is a drag and not a tap on ▲ or ▼. */
export const DRAG_SLOP = 8;

const AnimatedTxt = Animated.createAnimatedComponent(ThemedText);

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
 * A finger dragged down the wheel pulls the value above into the middle, one step
 * per `DRAG_STEP`; dragged up, the value below. Short of `DRAG_SLOP` a touch stays a
 * tap on ▲ or ▼. A drag past the lightest rung holds there (`onDown` does), and
 * turning back moves off it at once rather than after undoing the overshoot.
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
  const { tokens, size, color } = useLook();

  // The newest callbacks, read by a drag that outlives the render it began in.
  const latest = useRef({ onUp, onDown });
  useEffect(() => {
    latest.current = { onUp, onDown };
  }, [onUp, onDown]);
  const drag = useRef({ startY: 0, steps: 0 });

  const dragHandlers = {
    // Note where every touch starts, but let ▲ and ▼ have it as a tap.
    onStartShouldSetResponderCapture: (e: GestureResponderEvent) => {
      drag.current = { startY: e.nativeEvent.pageY, steps: 0 };
      return false;
    },
    // Past the slop it is a drag: take it, even from a button being pressed.
    onMoveShouldSetResponderCapture: (e: GestureResponderEvent) =>
      Math.abs(e.nativeEvent.pageY - drag.current.startY) > DRAG_SLOP,
    onResponderTerminationRequest: () => false,
    onResponderMove: (e: GestureResponderEvent) => {
      const want = Math.trunc((e.nativeEvent.pageY - drag.current.startY) / DRAG_STEP);
      while (drag.current.steps < want) {
        latest.current.onUp();
        drag.current.steps += 1;
      }
      while (drag.current.steps > want) {
        latest.current.onDown();
        drag.current.steps -= 1;
      }
    },
  };

  const step = (glyph: string, text: string | null, onPress: () => void, hint: string) => (
    <Pressable
      onPress={text == null ? undefined : onPress}
      disabled={text == null}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      accessibilityLabel={hint}
      style={{ height: size.wheelButtonHeight, gap: 8 }}
      className="w-full flex-row items-center justify-center">
      {text == null ? null : (
        <>
          <Text style={{ fontSize: 9, color: color('inkFaint') }}>{glyph}</Text>
          <ThemedText num weight={700} size={size.wheelNumberSize} tone="inkMuted" style={{ fontVariant: ['tabular-nums'] }}>
            {text}
          </ThemedText>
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
      {...dragHandlers}
      style={{
        backgroundColor: color(tokens.wheelBg),
        borderRadius: tokens.radiusLarge,
        paddingTop: 2,
        paddingBottom: 4,
        boxShadow: tokens.chipOutline ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}
      className="flex-1 items-center">
      {step('▲', above, onUp, `${label} up to ${above}`)}
      <View style={{ height: size.wheelMiddleHeight, gap: 6 }} className="flex-row items-center overflow-hidden">
        <AnimatedTxt
          key={value}
          entering={reduceMotion || direction == null ? undefined : direction === 'up' ? fromAbove : fromBelow}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          num
          weight={800}
          size={size.wheelValueSize}
          tone={changed ? 'changed' : 'ink'}
          style={{ lineHeight: Math.round(size.wheelValueSize * 0.9), fontVariant: ['tabular-nums'] }}>
          {value}
        </AnimatedTxt>
        {unit ? (
          <ThemedText numberOfLines={1} weight={500} size={15} tone="inkMuted" style={{ alignSelf: 'flex-end', paddingBottom: 14 }}>
            {unit}
          </ThemedText>
        ) : null}
      </View>
      {step('▼', below, onDown, `${label} down to ${below}`)}
    </View>
  );
}
