import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const HALF = { duration: 800, easing: Easing.inOut(Easing.ease) };

/**
 * A 10 dp dot that fades to 20% and back every 1.6 s while something is under way
 * (SPEC §5). Still when the phone's reduce-motion setting is on.
 */
export function PulseDot({ color, style }: { color: string; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduced) return;
    opacity.value = withRepeat(withSequence(withTiming(0.2, HALF), withTiming(1, HALF)), -1);
    return () => cancelAnimation(opacity);
  }, [reduced, opacity]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }, style, fade]} />;
}
