import React from 'react';
import { ScrollView } from 'react-native';

import { ExerciseSheet } from '@/components/exercise-sheet';
import type { PlanExercise } from '@/schema';
import { emptyWeekDraft } from '@/store/log';
import { act, fireEvent, renderWithProviders, waitFor } from '@/test-utils';

// Per the convention in `test-utils.tsx`: components reach into the store only for
// actions, so tests mock the boundary rather than driving AsyncStorage. Nothing
// here logs anything; this just lets the cards mount.
jest.mock('@/store/store', () => ({
  useStoreActions: () => ({
    logSet: jest.fn(),
    updateSet: jest.fn(),
    removeSet: jest.fn(),
    updateExercise: jest.fn(),
  }),
}));

/**
 * What this file is for: the sheet's *mounting* rule, which is invisible to every
 * other kind of check.
 *
 * Opening the sheet used to mount every exercise in the day. It now mounts the
 * current page and its immediate neighbours and never unmounts one again — and
 * both halves of that matter for reasons a screenshot cannot show. Too eager and
 * the sheet is slow to open; too aggressive and swiping away discards the weight
 * and reps someone dialled in but had not yet logged.
 *
 * It was verified by hand on a device once. This is what stops it regressing.
 */
const day: PlanExercise[] = [
  'shrug',
  'lateral_raise',
  'rear_delt_fly',
  'seated_shoulder_press',
  'cable_crunch',
].map((patternId) => ({
  patternId,
  targetSets: 3,
  targetReps: '10-12',
  targetWeightKg: 10,
  restSeconds: 60,
  notes: '',
}));

/**
 * Cards are counted by their set heading, which appears exactly once per mounted
 * card and nowhere else in the sheet.
 *
 * Not the implement label: a card can render several of those (the basis under the
 * ladder, plus a pill per implement when a movement has more than one), so
 * counting them counts pills, not cards.
 */
const mountedCards = (queryAllByText: (m: RegExp) => unknown[]) =>
  queryAllByText(/^SET \d+$/).length;

/**
 * The sheet presents itself on mount, through a portal — so the content is not in
 * the tree on the first pass and every query has to wait for it. Without this the
 * failure is an empty tree, which reads like a broken provider rather than a
 * pending effect.
 */
const openSheet = async (index: number) => {
  const r = await sheetAt(index);
  await waitFor(() => expect(r.queryByText(/ OF /)).toBeTruthy());
  return r;
};

const sheetAt = (index: number) =>
  renderWithProviders(
    <ExerciseSheet
      exercises={day}
      draft={emptyWeekDraft(1)}
      dayNumber={1}
      index={index}
      onIndexChange={jest.fn()}
      onDismiss={jest.fn()}
    />,
  );

/** The horizontal pager — the only `ScrollView` here that sets `pagingEnabled`. */
function pagerOf(r: Awaited<ReturnType<typeof sheetAt>>) {
  const found = r.root?.queryAll((n) => n.props.pagingEnabled === true) ?? [];
  if (found.length === 0) throw new Error('no paging ScrollView in the tree');
  return found[0] as Parameters<typeof fireEvent>[0];
}

describe('ExerciseSheet mounting', () => {
  it('does not mount the whole day to show one exercise', async () => {
    const { queryAllByText } = await openSheet(0);

    // Five exercises in the day; opening the first must not pay for all five.
    expect(mountedCards(queryAllByText)).toBeLessThan(day.length);
  });

  it('mounts the page you opened and one either side', async () => {
    const { queryAllByText, getAllByText } = await openSheet(2);

    // Twice: the sheet header names it, and the mounted card names it again.
    expect(getAllByText('Rear Delt Fly')).toHaveLength(2);
    // A swipe moves exactly one page, so a neighbour has to be there already.
    expect(mountedCards(queryAllByText)).toBe(3);
  });

  it('asks for fewer neighbours at the ends, not for pages that do not exist', async () => {
    const { queryAllByText } = await openSheet(0);

    expect(mountedCards(queryAllByText)).toBe(2);
  });

  /**
   * The bug: a sheet left open, the app backgrounded, and the sheet coming back
   * parked between two exercises.
   *
   * A `ScrollView` holds its offset in pixels while a page index is
   * `offset / width`, so a width change re-points the same offset at a different
   * place. Placement used to be one-shot — latched behind a `placed` ref on first
   * layout — and afterwards a layout pass updated the width and nothing re-scrolled.
   * Android re-lays this out going in and out of the background, so the pages
   * resized underneath an offset that stayed put.
   */
  it('re-anchors on its page when the width changes underneath it', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const r = await openSheet(2);
    const pager = pagerOf(r);
    scrollTo.mockClear();

    // What a background/foreground round trip does: a layout pass at a new width.
    await act(async () => {
      fireEvent(pager, 'layout', { nativeEvent: { layout: { width: 300 } } });
    });

    // Page 2 at the new width — not the pixel offset it was holding for the old one.
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ x: 600 }));
  });

  it('still renders every page, so the pager geometry never shifts', async () => {
    const { getByText } = await openSheet(0);

    // `pagingEnabled` snaps to multiples of the viewport: a page that came and
    // went would move every offset after it. The *pages* are unconditional; only
    // their contents are gated. The header names the day's length from the same
    // list the pager maps.
    expect(getByText('1 OF 5')).toBeTruthy();
  });
});
