import { withTiming } from 'react-native-reanimated';

/**
 * Lands at 1.16× and settles to 1 — a pop, not an entrance. It starts *oversized*
 * rather than at zero because the number is already on screen and only changing
 * meaning; scaling up from nothing would read as a different number arriving.
 */
export function popIn() {
  'worklet';
  return {
    initialValues: { transform: [{ scale: 1.16 }] },
    animations: { transform: [{ scale: withTiming(1, { duration: 220 }) }] },
  };
}
