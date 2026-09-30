import { useNavigationState } from '@react-navigation/native';
import React, { useEffect, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

/**
 * Same motion as the exercise sheet (`SHEET_MOTION`): one deceleration curve
 * across the app.
 */
const SCENE_MOTION = { duration: 200, easing: Easing.out(Easing.cubic) };

/**
 * Slides a tab's content in from the side it lives on.
 *
 * The native tab view's only transition is a cross-fade, which flashes the window
 * background mid-fade, so it is disabled (`disablePageAnimations`) and the motion is
 * rebuilt here.
 *
 * Only the incoming screen moves: the native swap marks the outgoing scene `GONE`
 * immediately, so there is nothing to animate against. A paired slide would need a
 * patch to the library's Kotlin.
 *
 * Translate, never fade: the gap is filled by the `sceneStyle` background, which
 * only works because a translate leaves the view opaque.
 */
export function SlideScene({ index, children }: { index: number; children: React.ReactNode }) {
  const active = useNavigationState((state) => state.index);
  const { width } = useWindowDimensions();

  // Where we came from decides whether this screen enters from the left or right.
  // Navigation state has the current index and no history, so the previous one is
  // held here.
  const previous = useRef(active);
  const offset = useSharedValue(0);

  useEffect(() => {
    const from = previous.current;
    previous.current = active;

    // Animate only the screen being entered, and only on a real change; the
    // `from === index` guard stops re-entering the current tab from sliding.
    if (active !== index || from === index) return;

    offset.value = from < index ? width : -width;
    offset.value = withTiming(0, SCENE_MOTION);
  }, [active, index, width, offset]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return <Animated.View style={[{ flex: 1 }, style]}>{children}</Animated.View>;
}
