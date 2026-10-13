import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, SlideInUp, SlideOutUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Arrival, useDayInfo, usePlanning } from '@/sync/planning';
import { useLook } from '@/theme/look';

/** How long the banner stays before it goes by itself. */
const SHOWN_MS = 6000;

/**
 * The phone's notification, drawn by the app (SPEC §3): a day he asked for is ready to
 * look over. It drops in from the top while the app is open, and only if he isn't
 * already watching that day's steps. Tap opens the plan; it goes after 6 s or on a
 * swipe up. Nothing reaches the phone's notification bar.
 */
export function ReadyBanner({ navigation }: { navigation: NavigationContainerRefWithCurrent<ReactNavigation.RootParamList> }) {
  const { onArrival } = usePlanning();
  const [shown, setShown] = useState<(Arrival & { id: number }) | null>(null);
  const count = useRef(0);

  useEffect(
    () =>
      onArrival((arrival) => {
        const route = navigation.getCurrentRoute();
        const params = route?.params as Partial<Arrival> | undefined;
        const watching = route?.name === 'Planning' && params?.week === arrival.week && params?.day === arrival.day;
        if (!watching) setShown({ ...arrival, id: ++count.current });
      }),
    [onArrival, navigation],
  );

  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), SHOWN_MS);
    return () => clearTimeout(t);
  }, [shown]);

  const dismiss = useCallback(() => setShown(null), []);

  if (!shown) return null;
  return (
    <Banner
      key={shown.id}
      arrival={shown}
      onOpen={() => {
        dismiss();
        navigation.navigate('Review', { week: shown.week, day: shown.day });
      }}
      onDismiss={dismiss}
    />
  );
}

function Banner({ arrival, onOpen, onDismiss }: { arrival: Arrival; onOpen: () => void; onDismiss: () => void }) {
  const { scheme } = useLook();
  const { top } = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { title } = useDayInfo(arrival.week, arrival.day);

  // A swipe up sends it away; a tap is left to the Pressable.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy < -8 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderRelease: (_, g) => {
          if (g.dy < -24) onDismiss();
        },
      }),
    [onDismiss],
  );

  const dark = scheme === 'dark';
  const ink = dark ? '#F2F2EE' : '#1A1C1E';

  return (
    // The inset sits on this plain view: on Android a layout animation drops an
    // animated view's own `top`, which put the banner under the status bar.
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: top + 6, paddingHorizontal: 8 }]}>
      <Animated.View
        {...swipe.panHandlers}
        entering={reduceMotion ? undefined : SlideInUp.duration(260).easing(Easing.out(Easing.ease))}
        exiting={reduceMotion ? undefined : SlideOutUp.duration(200)}
        style={{
          borderRadius: 20,
          backgroundColor: dark ? '#2D3135' : '#FFFFFF',
          boxShadow: '0 8px 28px rgba(0,0,0,0.28)',
        }}>
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`${title} is ready to look over. Tap to see the plan.`}
          style={{ paddingVertical: 12, paddingHorizontal: 14, gap: 2 }}>
          <Text style={{ fontSize: 12, color: ink, opacity: 0.7 }}>workouter · now</Text>
          <Text style={{ fontSize: 15, fontWeight: '600', color: ink }}>{`${title} is ready to look over`}</Text>
          <Text style={{ fontSize: 14, color: ink, opacity: 0.85 }}>Tap to see the plan</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
