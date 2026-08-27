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
 * How much of the container the sheet takes, leaving the rest as the peek.
 *
 * A **ratio**, not the old `PEEK = 96`. The six absolute constants this file used
 * to hold — peek, minimum height, two 320 floors, a drag distance and a fling
 * velocity — were all tuned on one device, and they were the reason "make the app
 * responsive" and "stop hand-rolling the sheet" were the same task. A proportion
 * gives a bigger peek on a tall screen and a smaller one on a short screen, which
 * is what the peek is for: showing enough of the day to prove it is still there.
 */
const SHEET_RATIO = '88%';

/**
 * Opening and closing motion — a curve, deliberately, not a spring.
 *
 * He asked for no bounce, and gorhom's Android default is already a timing curve
 * (250ms, `Easing.out(Easing.exp)`); the bounce he was reacting to belonged to the
 * hand-rolled sheet's `SlideInDown.springify()`, which the migration deleted. This
 * is set explicitly anyway for two reasons: gorhom's *iOS* default is a spring, so
 * without this the two platforms move differently for no reason, and 200ms reads
 * as quicker without ever looking abrupt at this distance of travel.
 *
 * `Easing.out(Easing.cubic)` rather than `exp`: exp is so front-loaded that most of
 * the movement is over in the first third, which reads as a snap followed by a
 * drift. Cubic keeps the same "fast then settle" shape with the settle still
 * visible.
 */
const SHEET_MOTION = { duration: 200, easing: Easing.out(Easing.cubic) };

/**
 * A page and its immediate neighbours — what has to be mounted for a swipe in
 * either direction to reveal a card that is already there rather than one that
 * appears a beat late.
 *
 * One either side, not two: a swipe moves exactly one page, so the second neighbour
 * cannot be reached without passing through the first and giving it a whole
 * animation's worth of time to mount.
 */
const neighbourhood = (i: number, count: number) =>
  new Set([i - 1, i, i + 1].filter((n) => n >= 0 && n < count));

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
 * **Why a library now, after this was hand-rolled once.** The bugs this file kept
 * producing were not app-logic bugs, they were coordinate bugs: the sheet sized
 * from the window when it lives above a native tab bar, then — in a second place,
 * months later — the keyboard inset measured from the window bottom while the
 * sheet's bottom edge was already a tab bar above it. Same mistake twice in one
 * file. That knowledge is OS behaviour, it changes between platform versions
 * (Android edge-to-edge stopped resizing the window and started overlaying an
 * inset), and holding it correctly is not this app's job. Nothing strategic was
 * being kept by owning it — unlike `expo-router`, where the argument is about
 * leaving Expo, not about wheels.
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

  // The caller mounts this component to open the sheet, so mounting is the cue to
  // present it. Nothing else ever presents it, which keeps "is the sheet open" a
  // single fact owned by the screen rather than a flag mirrored in two places.
  //
  // `useLayoutEffect`, not `useEffect`: it runs before paint, so the sheet starts
  // animating on the same frame it mounts instead of one frame later. A frame is
  // not the whole delay between tapping an exercise and seeing the sheet move —
  // most of that is mounting every exercise's card at once, below — but it is the
  // part that costs nothing to remove.
  useLayoutEffect(() => {
    sheetRef.current?.present();
  }, []);

  const { width: windowWidth } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(0);

  /**
   * The window is the *fallback*, never the source of truth.
   *
   * Pages must have a real width on the very first render. Left undefined they
   * size to their own content, and the `scrollTo(index * w)` below then lands
   * against widths that change out from under it — which parks the pager between
   * two pages, showing the previous exercise bleeding in on the left.
   */
  const page = pageWidth || windowWidth;

  /**
   * A page is as wide as the pager, **not as wide as the window.**
   *
   * The sheet draws a 3px ink border down each side, so its viewport is 6px
   * narrower than the screen. `pagingEnabled` snaps to multiples of that viewport,
   * while pages sized to the window are 6px wider than the step — so every page
   * lands 6px further right than the last. By the fifth exercise the card is ~30px
   * off, clipped at the right, with the neighbouring page bleeding in on the left.
   *
   * Measured rather than derived: subtracting a hardcoded 6 would just be the same
   * assumption written in a second place, and it would rot the moment the border
   * changes. This survived the migration unchanged — it was never a sheet bug.
   */
  const settledIndex = useRef(index);

  /**
   * The page width the pager's current offset was computed against.
   *
   * A horizontal `ScrollView` holds its offset in **pixels**, but a page index is
   * `offset / width` — so the moment the width changes underneath it, the offset it
   * is still holding points at a different place. Remembering what the offset was
   * last anchored to is what makes "the width moved" detectable at all.
   */
  const anchoredAt = useRef(0);

  /**
   * Which pages have a `HeroCard` in them. The pages themselves all exist from the
   * first render — this is only about what is *inside* them.
   *
   * Opening the sheet used to mount every exercise's card and SVG figure before the
   * sheet could present, which is the bulk of the delay between tapping a lift and
   * seeing the sheet move. A day is 5-8 exercises; you are looking at one.
   *
   * **Pages are revealed and then never hidden again.** The obvious version — keep
   * a window around the current page and unmount what leaves it — would throw away
   * `HeroCard`'s uncommitted state: the weight and reps you have dialled in but not
   * yet logged, and any set added with "+ Add set". Swiping two exercises away and
   * back would silently reset them. Growing the set costs one mount per exercise you
   * actually visit, which is what it would have cost anyway, just spread out.
   */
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

  // Measure only. Placing the pager is the effect's job below, because placement
  // has to happen again on every width change and not only on the first one.
  const onPagerLayout = (e: NativeSyntheticEvent<{ layout: { width: number } }>) => {
    const w = e.nativeEvent.layout.width;
    if (w === 0) return;
    setPageWidth(w);
  };

  /**
   * Keep the pager anchored on the page it is supposed to be on.
   *
   * Two separate reasons to re-anchor, and the second used to be missed entirely:
   *
   * **The index changed** — the segment bar was tapped, or the caller jumped us
   * somewhere. Animated, because that is a navigation the finger asked for.
   *
   * **The width changed.** This is the one that produced a sheet "stuck mid-swipe"
   * after backgrounding the app and coming back. Placement used to be one-shot,
   * latched behind a `placed` ref in `onPagerLayout`; afterwards a layout pass
   * updated `pageWidth` and nothing re-scrolled. Android re-lays this out on the
   * way in and out of the background — the recents animation, edge-to-edge insets
   * settling, and the sheet's own `keyboardBehavior="fillParent"` all trigger it —
   * so the pages resized while the offset stayed the pixel value it had before, and
   * the pager came back parked between two exercises. The old guard could not catch
   * it either: `pageWidth` was in the deps, but `settledIndex.current === index`
   * returned early whenever only the width had moved. Not animated, because nothing
   * navigated; the page is being put back where it already was.
   */
  useEffect(() => {
    if (pageWidth === 0) return;

    const movedIndex = settledIndex.current !== index;
    const movedWidth = anchoredAt.current !== pageWidth;
    if (!movedIndex && !movedWidth) return;

    settledIndex.current = index;
    anchoredAt.current = pageWidth;
    // Reveal before scrolling, not after: a jump from the segment bar can cross
    // several pages, and the one being scrolled *to* has to have a card in it by
    // the time the animation lands.
    reveal(index);
    pagerRef.current?.scrollTo({ x: index * pageWidth, animated: movedIndex && !movedWidth });
  }, [index, pageWidth, reveal]);

  /**
   * Put the pager back on its page when the app returns to the foreground.
   *
   * A page is only *settled* by `onMomentumScrollEnd`. Background the app mid-swipe
   * — finger already lifted, momentum still running — and that callback never
   * arrives: the scroll stops wherever it was, `settledIndex` still names the page
   * before the swipe, and nothing afterwards reconciles the two. Coming back to a
   * pager frozen between two exercises is exactly what that looks like.
   *
   * Re-anchoring on `settledIndex` rather than on the raw offset is deliberate. It
   * is the page the parent's `openExercise` also believes is open, so this restores
   * the agreement between them instead of picking a third answer. An interrupted
   * swipe resolves as "you are still on the exercise you were on", which is the
   * predictable outcome — and the swipe was never completed.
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

  // Otherwise a sheet closed mid-note leaves the keyboard up over the day list,
  // with nothing left on screen that it belongs to.
  const leave = useCallback(() => {
    Keyboard.dismiss();
    // `dismiss`, not `close`: the modal has to leave the portal, not just animate
    // shut, or the next open finds a sheet already mounted and closed.
    sheetRef.current?.dismiss();
  }, []);

  const renderBackdrop = useCallback(
    (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
      // Tapping the peek is the other way out — the same affordance the drag has,
      // for when your thumb is nowhere near the grabber.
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
   * Which exercises are done, as a primitive the handle can be memoised on.
   *
   * The segment bar genuinely depends on the draft — a segment fills when its
   * exercise is finished. But `handleComponent` takes a *function*, and React
   * reads a new function identity as a new component type, so it unmounts and
   * remounts the whole header. Depending on `draft` directly meant that happened
   * on every write to the week, which included every keystroke in the notes field
   * before those were held locally.
   *
   * A string of ones and zeroes changes only when a segment's fill actually
   * changes, which is the thing the header is allowed to react to.
   */
  const doneKey = exercises
    .map((ex, i) => {
      const d = draft.exercises[exerciseKey(dayNumber, i)];
      return d && isExerciseComplete(ex, d) ? '1' : '0';
    })
    .join('');

  const done = useMemo(() => [...doneKey].map((c) => c === '1'), [doneKey]);

  /**
   * The sheet's outline is drawn **once**, here, rather than on the handle and the
   * content separately.
   *
   * The hand-rolled sheet was a single view carrying the border and the top radius.
   * Splitting it into a handle plus content and leaving the border on both drew a
   * full-width rule across the middle of the sheet, under the segment bar. The
   * background spans handle and content together, so it is the only piece that can
   * own an outline that goes round the whole thing.
   */
  const renderBackground = useCallback(
    ({ style }: { style?: React.ComponentProps<typeof View>['style'] }) => (
      <View
        style={style}
        className="rounded-t-[24px] border-[3px] border-b-0 border-ink bg-ground"
      />
    ),
    [],
  );

  // Not an inline arrow: that is a new component *type* every render, which
  // unmounts and remounts the whole header — segment bar included — on each one.
  // `index` changes on every swipe, so that would be a remount per page.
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
      // Never let the sheet reach the status bar. Now that the container is the
      // whole window this is the *only* inset it needs, and it is a real one
      // rather than a correction for a container that stopped short.
      topInset={insets.top}
      enablePanDownToClose
      enableDynamicSizing={false}
      onDismiss={onDismiss}
      /**
       * **Drag lives on the handle only** — which is the same decision the
       * hand-rolled sheet made, for the same reason: a downward drag on the card
       * can never be a dismiss that was meant as a scroll.
       *
       * It matters more here than it did there. Every exercise in the day is
       * mounted at once, so N `BottomSheetScrollView`s register with the sheet's
       * gesture coordinator — and the pages have to be its scrollables, because
       * that is what scrolls the focused field out from behind the keyboard.
       * Turning content panning off means those N registrations only ever feed
       * keyboard handling, never gesture arbitration.
       */
      enableContentPanningGesture={false}
      /**
       * `fillParent` — the sheet grows upward to fill the container while the
       * keyboard is up, rather than being *lifted* off the bottom.
       *
       * `interactive`, the default, would also be correct now that the container is
       * the window: it translates the sheet up by the keyboard height, and that
       * height is finally measured against the same origin the sheet lives in.
       * `fillParent` is chosen anyway because it does not depend on the lift landing
       * on exactly the right number — the bottom edge simply never moves, so there
       * is no gap for a measurement to open.
       *
       * Nothing is lost by growing rather than lifting. The sheet is a fixed 88% of
       * the container and the space above the keyboard is roughly 65%, so no lift
       * could ever have shown the whole sheet. Keeping the *focused field* visible
       * was always the scrollable's job, not the sheet's.
       *
       * `restore` on blur puts the peek back, so the day is visible again the moment
       * you stop typing.
       *
       * **`adjustPan`, not `adjustResize`** — `BottomSheet.tsx` disables its own
       * keyboard response entirely when Android is in `adjustResize`, assuming the
       * OS shrinks the window instead. Under Expo's edge-to-edge Android the window
       * does *not* shrink, so `adjustResize` means neither mechanism runs and the
       * sheet does not move at all.
       */
      keyboardBehavior="fillParent"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustPan"
      enableBlurKeyboardOnGesture
      animationConfigs={SHEET_MOTION}
      backdropComponent={renderBackdrop}
      handleComponent={renderHandle}
      backgroundComponent={renderBackground}>
      {/* A plain `View`, **not** `BottomSheetView`. That component's own style is
          `position: absolute; left/top/right: 0` with no bottom and no height —
          it sizes to its content, which is what dynamic sizing needs and exactly
          wrong here. Inside it a `flex-1` ScrollView gets an unbounded height,
          decides all its content fits, never scrolls, and everything past the
          sheet's bottom edge is clipped away unreachable. The sheet's content area
          is already bounded by the snap point, so flex-1 on a plain View fills it.

          No border and no background: `renderBackground` draws both, once, behind
          the handle and this together. */}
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
            /* `BottomSheetScrollView`, not a plain one: it is the piece that knows
               about the sheet's keyboard state, and scrolling the focused Notes
               field up out from behind the keyboard is the only thing that can
               work here — the sheet is taller than the space above the keyboard,
               so lifting it is never enough on its own. */
            <BottomSheetScrollView
              key={`${ex.patternId}-${i}`}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ width: page }}
              contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 48 }}>
              {/* The page is always here so the pager's geometry never changes —
                  `pagingEnabled` snaps to multiples of the viewport, and a page that
                  came and went would move every offset after it. Only the card is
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
 * Grabber, title and segment strip — and, as the sheet's `handleComponent`, the
 * drag target too.
 *
 * Keeping all three in the handle is deliberate: together they are a target you
 * can find without looking, which is the point mid-set. The hand-rolled version
 * needed `collapsable={false}` here so Android's view flattening would not delete
 * the wrapper out from under the gesture; the library owns that now.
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
  /** Parallel to `exercises` — see `doneKey` in the sheet. */
  done: boolean[];
  index: number;
  exercise: PlanExercise;
  onSelect: (next: number) => void;
  onClose: () => void;
}) {
  return (
    // No border, radius or background here — the sheet's background component
    // draws all three around the handle and the content together.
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

        {/* An explicit way out. The drag and the scrim are both better when they
            work, but neither announces itself, and a sheet you cannot obviously
            leave is the wrong thing to hand someone mid-set. */}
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
 * The day, reduced to a strip of segments — one per exercise, filled when done.
 *
 * This is what the day list becomes inside the sheet. It stays tappable rather
 * than being a bare progress readout because order is not fixed: under time
 * pressure he reorders, and a strip that could only move forwards would make him
 * pass through a lift he has not done to reach the one he has.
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
            // The strip is thin; the touch target is not. Padding above and
            // below gives each segment a full-height column to be hit in.
            className="flex-1 py-2">
            <View
              // `ink` for done, not `mark`: this strip sits on `ground`, and in
              // Court light `mark` is the same RGB as the ground it is drawn on,
              // so a finished exercise rendered as nothing at all.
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
