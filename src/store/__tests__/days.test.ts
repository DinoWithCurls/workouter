import { sixDayPlan, validPlan } from '@/schema/__fixtures__/plan';
import { emptyWeekDraft, exerciseKey, ExerciseDraft, WeekDraft } from '@/store/log';

import { initialDayNumber } from '../days';

const draftWith = (patch: Partial<ExerciseDraft>): ExerciseDraft => ({
  sets: [],
  notes: '',
  ...patch,
});

const draft = (exercises: WeekDraft['exercises']): WeekDraft => ({
  ...emptyWeekDraft(3),
  exercises,
});

describe('initialDayNumber', () => {
  it('opens to day 1 when nothing has been logged yet', () => {
    expect(initialDayNumber(validPlan, emptyWeekDraft(3))).toBe(1);
  });

  it('opens to the first day that is not yet complete', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(1, 1)]: draftWith({ outcome: 'completed' }),
    });
    expect(initialDayNumber(validPlan, d)).toBe(2);
  });

  it('skips a completed day in the middle and lands on the next incomplete one', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(1, 1)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(2, 0)]: draftWith({ outcome: 'completed' }),
    });
    expect(initialDayNumber(validPlan, d)).toBe(3);
  });

  it('falls back to the last day once everything is complete', () => {
    const d = draft({
      [exerciseKey(1, 0)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(1, 1)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(2, 0)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(3, 0)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(3, 1)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(4, 0)]: draftWith({ outcome: 'completed' }),
      [exerciseKey(5, 0)]: draftWith({ outcome: 'completed' }),
    });
    expect(initialDayNumber(validPlan, d)).toBe(5);
  });

  it('is not special-cased at five days — a 6-day plan works the same way', () => {
    expect(initialDayNumber(sixDayPlan, emptyWeekDraft(1))).toBe(1);

    const d = draft({ [exerciseKey(1, 0)]: draftWith({ outcome: 'completed' }) });
    expect(initialDayNumber(sixDayPlan, d)).toBe(2);
  });
});
