import React from 'react';

import { HeroCard } from '@/components/hero-card';
import type { PlanExercise } from '@/schema';
import { emptyExerciseDraft, type ExerciseDraft } from '@/store/log';
import { fireEvent, renderWithProviders } from '@/test-utils';

/**
 * The store is mocked at its boundary so the card's *calls* are assertable.
 *
 * `HeroCard` is controlled — the draft arrives as a prop and does not change in
 * response to logging — so "did the set get logged" is only observable as a call
 * to the action. Driving a real `StoreProvider` would be testing the store, and
 * the store has its own tests.
 */
const mockActions = {
  logSet: jest.fn(),
  updateSet: jest.fn(),
  removeSet: jest.fn(),
  updateExercise: jest.fn(),
};

jest.mock('@/store/store', () => ({
  useStoreActions: () => mockActions,
}));

const exercise: PlanExercise = {
  patternId: 'shrug',
  targetSets: 3,
  targetReps: '10-12',
  targetWeightKg: 20,
  restSeconds: 90,
  notes: '',
};

/**
 * Queries come from the awaited render result, not the global `screen`.
 *
 * Two traps in RNTL 14, both of which fail in a way that says nothing about the
 * cause. `render` and `fireEvent` are **async** — miss an `await` and you get
 * "getByText is not a function", because you are destructuring a Promise. And
 * `screen` is a module binding that `render` reassigns, so re-exporting it through
 * `test-utils` snapshots the pre-render placeholder and every query reports
 * "render function has not been called".
 */
async function renderCard(draft: ExerciseDraft = emptyExerciseDraft()) {
  return renderWithProviders(
    <HeroCard exercise={exercise} draft={draft} dayNumber={1} exerciseIndex={1} />,
  );
}

beforeEach(() => {
  // Only our own spies: `jest.clearAllMocks()` would also strip the
  // implementations off the AsyncStorage mock the colourway provider hydrates from.
  Object.values(mockActions).forEach((fn) => fn.mockClear());
});

describe('HeroCard', () => {
  it('names the movement', async () => {
    const { getByText } = await renderCard();

    expect(getByText('Shrug')).toBeTruthy();
  });

  it('logs a set against the day and exercise it was given', async () => {
    const { getByText } = await renderCard();

    await fireEvent.press(getByText('LOG SET'));

    expect(mockActions.logSet).toHaveBeenCalledTimes(1);
    const [dayNumber, exerciseIndex] = mockActions.logSet.mock.calls[0];
    expect(dayNumber).toBe(1);
    expect(exerciseIndex).toBe(1);
  });

  it('records how the set felt', async () => {
    const { getByText } = await renderCard();

    await fireEvent.press(getByText('moderate'));

    expect(mockActions.updateExercise).toHaveBeenCalledWith(1, 1, { difficulty: 'moderate' });
  });

  /**
   * Notes are held locally while you type and written on blur, the same bargain
   * the set steppers make with `pending`.
   *
   * Writing through per keystroke put a new `WeekDraft` into the store per
   * character. The store is what the screen hangs off, so that re-walked the whole
   * week twice and changed the identity of the sheet's `handleComponent` — which
   * React reads as a new component type, remounting the grabber, title and segment
   * bar on every character typed.
   */
  it('holds notes while typing rather than writing every keystroke through', async () => {
    const { getByPlaceholderText } = await renderCard();

    await fireEvent.changeText(getByPlaceholderText('Notes'), 'dropped to 15kg');

    expect(mockActions.updateExercise).not.toHaveBeenCalled();
  });

  it('writes notes through to the draft on blur', async () => {
    const { getByPlaceholderText } = await renderCard();
    const field = getByPlaceholderText('Notes');

    await fireEvent.changeText(field, 'dropped to 15kg');
    await fireEvent(field, 'blur');

    expect(mockActions.updateExercise).toHaveBeenCalledWith(1, 1, { notes: 'dropped to 15kg' });
  });

  it('does not write on blur when the notes were not touched', async () => {
    const { getByPlaceholderText } = await renderCard();

    await fireEvent(getByPlaceholderText('Notes'), 'blur');

    expect(mockActions.updateExercise).not.toHaveBeenCalled();
  });
});
