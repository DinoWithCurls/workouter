import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroCard } from '@/components/hero-card';
import { getPattern } from '@/data/movement-library';
import type { PlanExercise } from '@/schema';
import { exerciseKey, isExerciseComplete, NO_DRAFT, type WeekDraft } from '@/store/log';

/** How far down you must drag before letting go dismisses instead of springing back. */
const DISMISS_AFTER = 110;

/** A flick this fast leaves even if it was short. */
const DISMISS_VELOCITY = 900;

/** Sideways movement that means "change exercise", so the sheet stops listening. */
const HORIZONTAL_SLOP = 15;

const SPRING = { damping: 20, stiffness: 220, mass: 0.6 };

/**
 * One exercise at a time, in a partial-height bottom sheet.
 *
 * This replaces the accordion. The reasoning was his: mid-workout you do not need
 * the day's context, and "accordions are clicks" — roughly 6–12 navigation taps a
 * session to open and close cards, against ~0 here.
 *
 * **Container and movement model are two separate decisions** (they were fused
 * once, so it is worth keeping them apart in the code too). The container is a
 * partial-height sheet — not a pushed route, whose per-exercise push/pop is the
 * friction being removed, and not full screen, because the peek of the day above
 * is what tells you where you are. The movement model is a horizontal pager.
 *
 * **Three gestures, kept apart by *where* they live rather than by arbitration:**
 * - sideways anywhere → previous / next exercise
 * - up/down on the card → the card's own content
 * - down **on the header** (grabber, title, segment strip) → dismiss
 *
 * The original sketch had the dismiss drag also work on the card body whenever
 * its scroll was already at the top. That needs a shared flag written by each
 * page's scroll handler and read by the pan — and with `reactCompiler` on, both
 * halves are rejected outright (a shared value written after an effect reads it,
 * and a shared value mutated through a prop). Confining the drag to the header is
 * not a workaround for the linter: it removes the ambiguity entirely, so a
 * downward drag on the card can never be a dismiss that was meant as a scroll.
 * The header is a wide, permanently visible target, and he is on gesture
 * navigation so nothing competes with it.
 */
export function ExerciseSheet({
  exercises,
  draft,
  dayNumber,
  index,
  onIndexChange,
  onDismiss,
}: {
  exercises: PlanExercise[];
  draft: WeekDraft;
  dayNumber: number;
  index: number;
  onIndexChange: (next: number) => void;
  onDismiss: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // The peek: enough of the day left visible above to keep your place, and to
  // give the sheet something to be *in front of*.
  const sheetHeight = Math.max(320, height - insets.top - 72);

  const pagerRef = useRef<ScrollView>(null);
  const dragY = useSharedValue(0);

  // Keep the pager on the index the segment bar (or the caller) asked for.
  // Latched against what we last settled on, or reacting to our own scroll
  // events would fight the finger mid-swipe.
  const settledIndex = useRef(index);
  useEffect(() => {
    if (settledIndex.current === index) return;
    settledIndex.current = index;
    pagerRef.current?.scrollTo({ x: index * width, animated: true });
  }, [index, width]);

  const onPagerSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next === settledIndex.current) return;
    settledIndex.current = next;
    Haptics.selectionAsync();
    onIndexChange(next);
  };

  const leave = () => {
    dragY.value = withTiming(sheetHeight, { duration: 180 }, (done) => {
      if (done) runOnJS(onDismiss)();
    });
  };

  const pan = Gesture.Pan()
    // Downward only. Flicking the header up must not drag the sheet off the top
    // of the screen.
    .activeOffsetY(10)
    .failOffsetX([-HORIZONTAL_SLOP, HORIZONTAL_SLOP])
    .onUpdate((e) => {
      dragY.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_AFTER || e.velocityY > DISMISS_VELOCITY) {
        dragY.value = withTiming(sheetHeight, { duration: 180 }, (done) => {
          if (done) runOnJS(onDismiss)();
        });
      } else {
        dragY.value = withSpring(0, SPRING);
      }
    });

  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.value }] }));

  const exercise = exercises[index];

  return (
    <View className="absolute inset-0 justify-end" pointerEvents="box-none">
      {/* Tapping the peek is the other way out — the same affordance the drag
          has, for when your thumb is nowhere near the grabber. */}
      <Pressable
        className="flex-1"
        accessibilityRole="button"
        accessibilityLabel="close exercise"
        onPress={leave}
      />

      <Animated.View
        entering={SlideInDown.springify().damping(20).stiffness(220)}
        style={[dragStyle, { height: sheetHeight }]}
        className="rounded-t-[24px] border-[3px] border-b-0 border-ink bg-ground">
        <GestureDetector gesture={pan}>
          {/* The drag handle is this whole block, not just the pill: grabber,
              title and segment strip together are a target you can find without
              looking, which is the point mid-set. */}
          <View>
            <View className="items-center pb-1 pt-2">
              <View className="h-1.5 w-12 rounded-full bg-ink/30" />
            </View>

            <View className="px-4 pb-2">
              <Text className="text-[11px] font-bold tracking-wider text-ink/50">
                {index + 1} OF {exercises.length}
              </Text>
              <Text className="text-lg font-black text-ink" numberOfLines={1}>
                {getPattern(exercise.patternId)?.name ?? exercise.patternId}
              </Text>
            </View>

            <SegmentBar
              exercises={exercises}
              draft={draft}
              dayNumber={dayNumber}
              index={index}
              onSelect={onIndexChange}
            />
          </View>
        </GestureDetector>

        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onPagerSettled}
          // Without this the pager takes vertical drags on Android before the
          // card's own scroll ever sees them.
          directionalLockEnabled
          keyboardShouldPersistTaps="handled"
          className="flex-1">
          {exercises.map((ex, i) => (
            <ScrollView
              key={`${ex.patternId}-${i}`}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ width }}
              contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 48 }}>
              <HeroCard
                exercise={ex}
                draft={draft.exercises[exerciseKey(dayNumber, i)] ?? NO_DRAFT}
                dayNumber={dayNumber}
                exerciseIndex={i}
              />
            </ScrollView>
          ))}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

/**
 * The day, reduced to a strip of segments — one per exercise, filled when done.
 *
 * This is what the day list becomes inside the sheet. It stays tappable rather
 * than being a bare progress readout because order is not fixed: under time
 * pressure he reorders, and a strip that could only move forwards would make him
 * pass through a lift he has not done to reach the one he has.
 */
function SegmentBar({
  exercises,
  draft,
  dayNumber,
  index,
  onSelect,
}: {
  exercises: PlanExercise[];
  draft: WeekDraft;
  dayNumber: number;
  index: number;
  onSelect: (next: number) => void;
}) {
  return (
    <View className="flex-row gap-1 px-4 pb-3 pt-1">
      {exercises.map((ex, i) => {
        const d = draft.exercises[exerciseKey(dayNumber, i)];
        const done = d ? isExerciseComplete(ex, d) : false;
        const current = i === index;

        return (
          <Pressable
            key={i}
            onPress={() => {
              Haptics.selectionAsync();
              onSelect(i);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: current }}
            accessibilityLabel={`${getPattern(ex.patternId)?.name ?? ex.patternId}${
              done ? ', done' : ''
            }`}
            // The strip is thin; the touch target is not. Padding above and
            // below gives each segment a full-height column to be hit in.
            className="flex-1 py-2">
            <View
              className={`h-1.5 rounded-full ${
                current ? 'bg-state' : done ? 'bg-mark' : 'bg-ink/20'
              }`}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
