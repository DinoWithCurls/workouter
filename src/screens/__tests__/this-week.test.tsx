import React from 'react';

import type { Plan } from '@/schema';
import { validPlan } from '@/schema/__fixtures__/plan';
import ThisWeekScreen from '@/screens/this-week';
import { emptyWeekDraft, exerciseKey, type WeekDraft } from '@/store/log';
import { renderWithProviders } from '@/test-utils';

/**
 * The store is mocked so the *screen* can be driven directly: what matters here is
 * which day it lands on when the plan underneath it changes, and that is a
 * question about the screen's own state, not about persistence.
 */
let mockStoreState: { ready: boolean; plan: Plan | null; draft: WeekDraft | null; weeks: number[] };

jest.mock('@/store/store', () => ({
  useStore: () => mockStoreState,
  useStoreActions: () => ({
    logSet: jest.fn(),
    updateSet: jest.fn(),
    removeSet: jest.fn(),
    updateExercise: jest.fn(),
  }),
}));

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

/** Week 5's plan, with days 1 and 2 fully logged so the screen opens on day 3. */
function partlyTrained(): WeekDraft {
  const draft = emptyWeekDraft(validPlan.week);
  for (const day of validPlan.days.slice(0, 2)) {
    day.exercises.forEach((exercise, i) => {
      draft.exercises[exerciseKey(day.dayNumber, i)] = {
        sets: [],
        completed: true,
        notes: '',
      };
    });
  }
  return draft;
}

/** A fresh plan for the following week — nothing logged against it yet. */
const nextWeek: Plan = { ...validPlan, week: validPlan.week + 1 };

describe('ThisWeekScreen day selection', () => {
  // The day on screen is identified by the exercise rows it renders, not by its
  // label — the label also appears on its chip in the day selector, so it is on
  // screen whether or not that day is the one selected.
  it('opens on the first day that is not finished', async () => {
    mockStoreState = { ready: true, plan: validPlan, draft: partlyTrained(), weeks: [validPlan.week] };
    const { getByText } = await renderWithProviders(<ThisWeekScreen />);

    expect(getByText('Leg Press')).toBeTruthy(); // day 3, the first unfinished
  });

  /**
   * The README's headline behaviour: "It opens on the first session you haven't
   * finished yet." That is seeded once, in a `useState` initializer, and `Week` is
   * never remounted when the plan changes — so importing next week's plan while
   * the screen is already mounted leaves the old day selected.
   */
  it('lands on day 1 of a freshly imported week', async () => {
    mockStoreState = { ready: true, plan: validPlan, draft: partlyTrained(), weeks: [validPlan.week] };
    const { rerender, getByText, queryByText } = await renderWithProviders(<ThisWeekScreen />);

    expect(getByText('Leg Press')).toBeTruthy();

    // What `importPlan` does: swap the plan and hand back an empty draft.
    mockStoreState = {
      ready: true,
      plan: nextWeek,
      draft: emptyWeekDraft(nextWeek.week),
      weeks: [validPlan.week, nextWeek.week],
    };
    await rerender(<ThisWeekScreen />);

    expect(getByText(`WEEK ${nextWeek.week} · ${nextWeek.phase.toUpperCase()}`)).toBeTruthy();

    // Nothing is logged against the new week, so day 1 is the first unfinished one.
    expect(getByText('Lateral Raise')).toBeTruthy();
    expect(queryByText('Leg Press')).toBeNull();
  });
});
