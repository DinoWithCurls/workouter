import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useLook } from '@/theme/look';

/**
 * An on/off switch, 48 × 28 with a 20 knob that slides 20 in 160 ms. On is `selectedBg`,
 * off is `rule`. The whole row it sits in should toggle it too; this is the mark.
 */
export function Switch({ value, onChange, accessibilityLabel }: { value: boolean; onChange: (next: boolean) => void; accessibilityLabel: string }) {
  const { tokens, color } = useLook();
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(value ? 20 : 0);
  useEffect(() => {
    x.value = reduceMotion ? (value ? 20 : 0) : withTiming(value ? 20 : 0, { duration: 160, easing: Easing.out(Easing.cubic) });
  }, [value, reduceMotion, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      hitSlop={10}
      style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: color(value ? tokens.selectedBg : 'rule') }}>
      <Animated.View style={[{ position: 'absolute', top: 4, left: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: color(value ? tokens.selectedFg : 'inkMuted') }, knob]} />
    </Pressable>
  );
}
