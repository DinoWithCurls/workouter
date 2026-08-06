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
 * Same motion as the exercise sheet (`SHEET_MOTION`). One app, one deceleration
 * curve — a slide that eased differently would read as a different app.
 */
const SCENE_MOTION = { duration: 200, easing: Easing.out(Easing.cubic) };

/**
 * Slides a tab's content in from the side it lives on.
 *
 * **Why this is in JS at all.** The native tab view offers exactly one transition,
 * `MaterialFadeThrough`, and that cross-fade *was* the white flicker — mid-fade both
 * scenes are translucent and the window background shows through. We turned it off
 * with `disablePageAnimations`, so any motion has to be rebuilt here.
 *
 * **Only the incoming screen moves.** The native swap sets the outgoing scene to
 * `GONE` the instant the index changes, so there is no outgoing view left to animate
 * against — this is a slide-in over a static background, not two screens travelling
 * together. Getting the paired version means patching the library's Kotlin to use
 * `Slide()` instead of `MaterialFadeThrough`, which is a native change and a rebuild.
 *
 * **Translate, never fade.** The gap this opens is filled by the scene wrapper's
 * `sceneStyle` background. That background is load-bearing: without it the gap shows
 * the window background and the flicker comes back wearing a different costume. It
 * works here only because a translate leaves the view fully opaque — the same
 * background could not survive the alpha fade this replaced.
 */
export function SlideScene({ index, children }: { index: number; children: React.ReactNode }) {
  const active = useNavigationState((state) => state.index);
  const { width } = useWindowDimensions();

  // Where we came *from*, which is the only thing that says whether this screen
  // should enter from the left or the right. Navigation state carries the current
  // index and no history, so the previous one has to be held here.
  const previous = useRef(active);
  const offset = useSharedValue(0);

  useEffect(() => {
    const from = previous.current;
    previous.current = active;

    // Animate only the screen being entered, and only on a real change. Without the
    // `from === index` guard, re-entering the tab you are already on would kick off
    // a slide from nowhere.
    if (active !== index || from === index) return;

    offset.value = from < index ? width : -width;
    offset.value = withTiming(0, SCENE_MOTION);
  }, [active, index, width, offset]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return <Animated.View style={[{ flex: 1 }, style]}>{children}</Animated.View>;
}
