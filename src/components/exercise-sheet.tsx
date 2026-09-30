import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroCard } from '@/components/hero-card';
import { hitSlopTo } from '@/components/ui/hit-slop';
import { getPattern } from '@/data';
import type { PlanExercise } from '@/schema';
import { exerciseKey, isExerciseComplete, NO_DRAFT, type WeekDraft } from '@/store/log';

/**
 * Share of the container the sheet takes; the rest is the peek of the day above.
 * A ratio so the peek scales with screen height.
 */
const SHEET_RATIO = '88%';

/**
 * Open/close motion: a timing curve, no bounce. Set explicitly so iOS, whose
 * library default is a spring, matches Android. `cubic` keeps "fast then settle"
 * with a visible settle; `exp` is so front-loaded it reads as a snap.
 */
const SHEET_MOTION = { duration: 200, easing: Easing.out(Easing.cubic) };

/**
 * A page and its immediate neighbours: what must be mounted so a swipe in either
 * direction reveals a card that is already there. One page moves per swipe, so a
 * second neighbour is never needed.
 */
const neighbourhood = (i: number, count: number) =>
  new Set([i - 1, i, i + 1].filter((n) => n >= 0 && n < count));

/**
 * One exercise at a time, in a partial-height bottom sheet with a horizontal pager.
 * Mid-workout the day's context is not needed, and a sheet avoids per-exercise
 * navigation taps; the peek of the day above shows where you are.
 *
 * Built on `@gorhom/bottom-sheet`: sizing above a native tab bar, keyboard insets
 * and edge-to-edge behaviour are OS details better left to the library.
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
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModal>(null);
  const pagerRef = useRef<ScrollView>(null);

  // Mounting is the cue to present, so "is the sheet open" is owned by the screen.
  // Layout effect so the animation starts on the mount frame.
  useLayoutEffect(() => {
    sheetRef.current?.present();
  }, []);

  const { width: windowWidth } = useWindowDimensions();
  // Pages are as wide as the measured pager, not the window: the sheet's side
  // borders make the viewport narrower than the screen, and `pagingEnabled` snaps
  // to viewport multiples, so window-wide pages would drift further off each page.
  const [pageWidth, setPageWidth] = useState(0);

  // The window width is only a fallback: pages need a real width on the first
  // render, or `scrollTo(index * w)` lands against a changing width and parks the
  // pager between two pages.
  const page = pageWidth || windowWidth;

  // The page the pager is settled on.
  const settledIndex = useRef(index);

  // The page width the pager's pixel offset was last computed against, so a width
  // change is detectable.
  const anchoredAt = useRef(0);

  // Which pages have a `HeroCard`. All pages exist from the first render (stable
  // pager geometry); this only controls what is inside them, so opening the sheet
  // does not mount every card. Pages are only ever added, never unmounted:
  // unmounting would drop a card's uncommitted weight/reps and added sets.
  const [live, setLive] = useState(() => neighbourhood(index, exercises.length));
  const reveal = useCallback(
    (i: number) =>
      setLive((prev) => {
        const next = neighbourhood(i, exercises.length);
        // Same set is the common case — every settle past the first visit.
        if ([...next].every((n) => prev.has(n))) return prev;
        return new Set([...prev, ...next]);
      }),
    [exercises.length],
  );

  // Measure only; placement happens in the effect below because it must repeat on
  // every width change.
  const onPagerLayout = (e: NativeSyntheticEvent<{ layout: { width: number } }>) => {
    const w = e.nativeEvent.layout.width;
    if (w === 0) return;
    setPageWidth(w);
  };

  /**
   * Keep the pager on its page. Re-anchors when the index changes (animated: a
   * navigation) and when the width changes (not animated). Android re-lays out on
   * backgrounding and edge-to-edge inset changes, which would otherwise leave the
   * pager parked between two pages.
   */
  useEffect(() => {
    if (pageWidth === 0) return;

    const movedIndex = settledIndex.current !== index;
    const movedWidth = anchoredAt.current !== pageWidth;
    if (!movedIndex && !movedWidth) return;

    settledIndex.current = index;
    anchoredAt.current = pageWidth;
    // Reveal first so the target page has a card when the animation lands.
    reveal(index);
    pagerRef.current?.scrollTo({ x: index * pageWidth, animated: movedIndex && !movedWidth });
  }, [index, pageWidth, reveal]);

  /**
   * Re-anchor on foreground. `onMomentumScrollEnd` never fires if the app is
   * backgrounded mid-swipe, leaving the pager between pages; this restores the page
   * the parent already considers open.
   */
  useEffect(() => {
    if (pageWidth === 0) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      pagerRef.current?.scrollTo({ x: settledIndex.current * pageWidth, animated: false });
    });
    return () => subscription.remove();
  }, [pageWidth]);

  const onPagerSettled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / page);
    if (next === settledIndex.current) return;
    settledIndex.current = next;
    reveal(next);
    onIndexChange(next);
  };

  // Dismiss the keyboard so it does not outlive the sheet.
  const leave = useCallback(() => {
    Keyboard.dismiss();
    // dismiss, not close: the modal must leave the portal, or the next open finds
    // a sheet already mounted and closed.
    sheetRef.current?.dismiss();
  }, []);

  const renderBackdrop = useCallback(
    (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
      // Tapping the peek closes, like dragging the handle.
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  const exercise = exercises[index];

  /**
   * Completion flags as a string so the handle can be memoised on it.
   * `handleComponent` is a function and a new identity remounts the header, so
   * depending on `draft` would remount it on every write.
   */
  const doneKey = exercises
    .map((ex, i) => {
      const d = draft.exercises[exerciseKey(dayNumber, i)];
      return d && isExerciseComplete(ex, d) ? '1' : '0';
    })
    .join('');

  const done = useMemo(() => [...doneKey].map((c) => c === '1'), [doneKey]);

  // The outline is drawn once, by the background, which spans handle and content;
  // a border on each would rule a line across the middle of the sheet.
  const renderBackground = useCallback(
    ({ style }: { style?: React.ComponentProps<typeof View>['style'] }) => (
      <View
        style={style}
        className="rounded-t-[24px] border-[3px] border-b-0 border-ink bg-ground"
      />
    ),
    [],
  );

  // Memoised: a new function identity is a new component type and would remount
  // the header, segment bar included, on every swipe.
  const renderHandle = useCallback(
    () => (
      <Header
        exercises={exercises}
        done={done}
        index={index}
        exercise={exercise}
        onSelect={onIndexChange}
        onClose={leave}
      />
    ),
    [exercises, done, index, exercise, onIndexChange, leave],
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={[SHEET_RATIO]}
      // Keeps the sheet off the status bar.
      topInset={insets.top}
      enablePanDownToClose
      enableDynamicSizing={false}
      onDismiss={onDismiss}
      /**
       * Drag lives on the handle only, so a downward scroll on a card is never a
       * dismiss. The pages are still the sheet's scrollables, which is what scrolls
       * the focused field out from behind the keyboard.
       */
      enableContentPanningGesture={false}
      /**
       * `fillParent`: the sheet grows upward while the keyboard is up instead of
       * being lifted, so its bottom edge never moves and nothing depends on a
       * measurement. Keeping the focused field visible is the scrollable's job.
       * `restore` brings the peek back on blur. `adjustPan`, not `adjustResize`:
       * the library disables its keyboard handling under `adjustResize`, but
       * edge-to-edge Android does not resize the window.
       */
      keyboardBehavior="fillParent"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustPan"
      enableBlurKeyboardOnGesture
      animationConfigs={SHEET_MOTION}
      backdropComponent={renderBackdrop}
      handleComponent={renderHandle}
      backgroundComponent={renderBackground}>
      {/* A plain `View`, not `BottomSheetView`: the latter sizes to its content,
          which gives the flex-1 ScrollView an unbounded height so it never scrolls.
          The content area is already bounded by the snap point. No border or
          background here; `renderBackground` draws both. */}
      <View className="flex-1">
        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onLayout={onPagerLayout}
          onMomentumScrollEnd={onPagerSettled}
          keyboardShouldPersistTaps="handled"
          className="flex-1">
          {exercises.map((ex, i) => (
            /* `BottomSheetScrollView` knows the sheet's keyboard state, so it can
               scroll the focused Notes field out from behind the keyboard. */
            <BottomSheetScrollView
              key={`${ex.patternId}-${i}`}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ width: page }}
              contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 48 }}>
              {/* The page always exists so pager geometry is stable
                  (`pagingEnabled` snaps to viewport multiples); only the card is
                  conditional. */}
              {live.has(i) ? (
                <HeroCard
                  exercise={ex}
                  draft={draft.exercises[exerciseKey(dayNumber, i)] ?? NO_DRAFT}
                  dayNumber={dayNumber}
                  exerciseIndex={i}
                />
              ) : null}
            </BottomSheetScrollView>
          ))}
        </ScrollView>
      </View>
    </BottomSheetModal>
  );
}

/**
 * Grabber, title and segment strip. As the sheet's `handleComponent` it is also
 * the drag target, one findable without looking.
 */
function Header({
  exercises,
  done,
  index,
  exercise,
  onSelect,
  onClose,
}: {
  exercises: PlanExercise[];
  /** Parallel to `exercises`; see `doneKey`. */
  done: boolean[];
  index: number;
  exercise: PlanExercise;
  onSelect: (next: number) => void;
  onClose: () => void;
}) {
  return (
    // No border, radius or background: the sheet's background draws them around
    // handle and content.
    <View className="pt-2">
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

        {/* Explicit way out; the drag and scrim do not announce themselves. */}
        <Pressable
          onPress={onClose}
          hitSlop={hitSlopTo(36)}
          accessibilityRole="button"
          accessibilityLabel="close exercise"
          className="h-9 w-9 items-center justify-center rounded-full border-[2.5px] border-ink bg-chip">
          <Text className="text-sm font-black leading-none text-ink">✕</Text>
        </Pressable>
      </View>

      <SegmentBar exercises={exercises} done={done} index={index} onSelect={onSelect} />
    </View>
  );
}

/**
 * The day as a strip of segments, one per exercise, filled when done. Tappable
 * because exercise order is not fixed.
 */
function SegmentBar({
  exercises,
  done: doneFlags,
  index,
  onSelect,
}: {
  exercises: PlanExercise[];
  done: boolean[];
  index: number;
  onSelect: (next: number) => void;
}) {
  return (
    <View className="flex-row gap-1 px-4 pb-3 pt-1">
      {exercises.map((ex, i) => {
        const done = doneFlags[i] ?? false;
        const current = i === index;

        return (
          <Pressable
            key={i}
            onPress={() => onSelect(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: current }}
            accessibilityLabel={`${getPattern(ex.patternId)?.name ?? ex.patternId}${
              done ? ', done' : ''
            }`}
            // Thin strip, full-height touch target.
            className="flex-1 py-2">
            <View
              // `ink` for done, not `mark`: in the light colourway `mark` equals the
              // ground colour, so a finished segment would vanish.
              className={`h-1.5 rounded-full ${
                current ? 'bg-state' : done ? 'bg-ink' : 'bg-track'
              }`}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
