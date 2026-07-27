import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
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
  useAnimatedKeyboard,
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

/**
 * How much of the day is left showing above the sheet.
 *
 * Big enough to be a *target*, not a hairline: it is one of the two ways out, and
 * a scrim you cannot reliably hit is not an exit.
 */
const PEEK = 96;

const SPRING = { damping: 20, stiffness: 220, mass: 0.6 };

/**
 * Floor for the sheet once the keyboard has taken its share.
 *
 * Low on purpose: with a keyboard up, a short sheet showing the header and the
 * field you are typing into is the correct outcome. It exists only so a freakishly
 * tall keyboard cannot collapse the sheet to nothing.
 */
const MIN_SHEET = 180;

/**
 * Module scope, and a wrapper rather than a reference to the method.
 *
 * `Keyboard` is an *instance* of `KeyboardImpl`, so writing `runOnJS(Keyboard.dismiss)`
 * inside a worklet puts the property access in the worklet — which captures the whole
 * instance in its closure and throws "Cannot copy value of type `KeyboardImpl`" at
 * render time. A plain function does cross.
 */
function dismissKeyboard() {
  Keyboard.dismiss();
}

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

  /**
   * The sheet is sized from its **measured container**, not from the window.
   *
   * Deriving it as `height - insets.top - PEEK` was wrong by the height of the
   * native tab bar, which sits below this container and which the window height
   * knows nothing about. The sheet came out taller than the space it lived in, so
   * the `flex-1` peek above it collapsed to nothing — no scrim left to tap — and
   * the grabber was pushed up under the status bar, where Android owns the touch.
   * Both exits were gone at once, and the only draggable strip was whatever
   * slipped below the system bar.
   *
   * Measuring costs one extra frame and cannot be wrong about a bar it never has
   * to know about.
   */
  const [containerHeight, setContainerHeight] = useState(0);
  const sheetHeight =
    containerHeight > 0
      ? Math.max(320, containerHeight - PEEK)
      : Math.max(320, height - insets.top - insets.bottom - PEEK * 2);

  const pagerRef = useRef<ScrollView>(null);
  const dragY = useSharedValue(0);

  /**
   * A page is as wide as the pager, **not as wide as the window.**
   *
   * The sheet draws a 3px ink border down each side, so its viewport is 6px
   * narrower than the screen. `pagingEnabled` snaps to multiples of that viewport,
   * while pages sized to the window are 6px wider than the step — so every page
   * lands 6px further right than the last. By the fifth exercise the card is ~30px
   * off, clipped at the right, with the neighbouring page bleeding in on the left.
   * It looked fine on page 0 because nothing had accumulated yet, which is exactly
   * what made it look like a scrolling bug rather than a sizing one.
   *
   * Measured rather than derived: subtracting a hardcoded 6 would just be the same
   * assumption written in a second place, and it would rot the moment the border
   * changes.
   */
  const [pageWidth, setPageWidth] = useState(0);
  const page = pageWidth || width;

  // Keep the pager on the index the segment bar (or the caller) asked for.
  // Latched against what we last settled on, or reacting to our own scroll
  // events would fight the finger mid-swipe.
  const settledIndex = useRef(index);
  useEffect(() => {
    if (settledIndex.current === index || pageWidth === 0) return;
    settledIndex.current = index;
    pagerRef.current?.scrollTo({ x: index * pageWidth, animated: true });
  }, [index, pageWidth]);

  /**
   * Put the pager on the exercise that was actually opened.
   *
   * The effect above cannot do it: `settledIndex` starts life holding the opening
   * index, so on mount it matches and returns early. The pager therefore stayed on
   * page 0 while the header read "5 of 5" — and the first swipe reported position
   * 1, dropping you on the first exercise. Tapping the last lift in the day landed
   * you on the first one.
   *
   * Done from the pager's own layout rather than an effect, because scrolling to an
   * offset is meaningless until there is a width to scroll within — and that width
   * is the thing this measures.
   */
  const placed = useRef(false);
  const onPagerLayout = (e: NativeSyntheticEvent<{ layout: { width: number } }>) => {
    const w = e.nativeEvent.layout.width;
    if (w === 0) return;
    setPageWidth(w);
    if (placed.current) return;
    placed.current = true;
    if (index > 0) pagerRef.current?.scrollTo({ x: index * w, animated: false });
  };

  const onPagerSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / page);
    if (next === settledIndex.current) return;
    settledIndex.current = next;
    Haptics.selectionAsync();
    onIndexChange(next);
  };

  const leave = () => {
    // Otherwise a sheet closed mid-note leaves the keyboard up over the day list,
    // with nothing left on screen that it belongs to.
    Keyboard.dismiss();
    dragY.value = withTiming(sheetHeight, { duration: 180 }, (done) => {
      if (done) runOnJS(onDismiss)();
    });
  };

  const pan = Gesture.Pan()
    // Downward only. Flicking the header up must not drag the sheet off the top
    // of the screen.
    //
    // No `failOffsetX`: an earlier version bailed out on 15px of sideways drift,
    // which made the drag feel like it only worked if you found exactly the right
    // spot. Nothing in the header wants a horizontal gesture — the segment strip
    // is taps, and the pager is a sibling — so there is nothing to yield to, and
    // a thumb dragging down a phone is never perfectly vertical.
    .activeOffsetY(8)
    .onUpdate((e) => {
      dragY.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_AFTER || e.velocityY > DISMISS_VELOCITY) {
        runOnJS(dismissKeyboard)();
        dragY.value = withTiming(sheetHeight, { duration: 180 }, (done) => {
          if (done) runOnJS(onDismiss)();
        });
      } else {
        dragY.value = withSpring(0, SPRING);
      }
    });

  /**
   * The sheet gets out of the keyboard's way itself.
   *
   * There is no `KeyboardAvoidingView` here and adding one would not help: its
   * Android path is built on the window resizing, and under Expo's edge-to-edge
   * Android (SDK 54+) the keyboard does not resize the window — it arrives as an
   * IME inset laid *over* the app. So `containerHeight` above never changes when
   * the keyboard opens, the sheet keeps its full height, and everything in the
   * bottom half of the card — the notes field included — sits behind the keyboard.
   *
   * `useAnimatedKeyboard` reads that inset directly, which is why it works where
   * the resize-based approach cannot. Reanimated is already here; this needs no new
   * dependency.
   *
   * The bottom edge rides the top of the keyboard (`marginBottom`) while the height
   * gives up exactly as much, so the *top* edge does not move: the grabber, title
   * and segment strip stay where your thumb left them, and only the card's scroll
   * viewport shrinks — which is what lets the focused field scroll into view like
   * any other content.
   */
  // Destructured so the worklet below closes over the SharedValue alone, rather than
  // the object holding it. Same class of trap as `dismissKeyboard` above.
  const { height: keyboardHeight } = useAnimatedKeyboard();

  const sheetStyle = useAnimatedStyle(() => {
    const kb = keyboardHeight.value;
    // Reserve `insets.top` too, not just the keyboard: without it, a keyboard
    // tall enough to close the peek gap pins the sheet's top flush to the
    // container edge, which is the status bar's turf, not the sheet's.
    const room = containerHeight > 0 ? containerHeight - kb - insets.top : sheetHeight;

    return {
      height: Math.max(MIN_SHEET, Math.min(sheetHeight, room)),
      marginBottom: kb,
      transform: [{ translateY: dragY.value }],
    };
  });

  const exercise = exercises[index];

  return (
    <View
      className="absolute inset-0 justify-end"
      pointerEvents="box-none"
      onLayout={(e) => setContainerHeight(e.nativeEvent.layout.height)}>
      {/* Tapping the peek is the other way out — the same affordance the drag
          has, for when your thumb is nowhere near the grabber. */}
      <Pressable
        className="flex-1"
        accessibilityRole="button"
        accessibilityLabel="close exercise"
        onPress={leave}
      />

      <Animated.View
        entering={SlideInDown.springify()
          .damping(SPRING.damping)
          .stiffness(SPRING.stiffness)
          .mass(SPRING.mass)}
        style={sheetStyle}
        className="rounded-t-[24px] border-[3px] border-b-0 border-ink bg-ground">
        <GestureDetector gesture={pan}>
          {/* The drag handle is this whole block, not just the pill: grabber,
              title and segment strip together are a target you can find without
              looking, which is the point mid-set.

              `collapsable={false}` because Android's view flattening will happily
              delete a plain wrapper View that has no style of its own — and a view
              that does not exist natively cannot receive a gesture. */}
          <View collapsable={false} className="pt-2">
            <View className="items-center pb-1">
              <View className="h-1.5 w-12 rounded-full bg-ink/30" />
            </View>

            <View className="flex-row items-start gap-2 px-4 pb-2">
              <View className="flex-1">
                <Text className="text-[11px] font-bold tracking-wider text-ink/50">
                  {index + 1} OF {exercises.length}
                </Text>
                <Text className="text-lg font-black text-ink" numberOfLines={1}>
                  {getPattern(exercise.patternId)?.name ?? exercise.patternId}
                </Text>
              </View>

              {/* An explicit way out. The drag and the scrim are both better when
                  they work, but neither announces itself, and a sheet you cannot
                  obviously leave is the wrong thing to hand someone mid-set. */}
              <Pressable
                onPress={leave}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="close exercise"
                className="h-9 w-9 items-center justify-center rounded-full border-[2.5px] border-ink bg-chip">
                <Text className="text-sm font-black leading-none text-ink">✕</Text>
              </Pressable>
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
          onLayout={onPagerLayout}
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
              style={{ width: page }}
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
