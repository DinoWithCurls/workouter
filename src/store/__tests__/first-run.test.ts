import type { Profile } from '@/api/schema';
import {
  answersFrom,
  dayCounts,
  experienceOptions,
  goalOptions,
  mergeAnswers,
  splitForDays,
  splitOptions,
  readySummary,
  toggleGoal,
} from '../first-run';

/**
 * A stored profile with everything First run does not touch: issues, holds, notes, a
 * key nothing here knows, and the keys in an order a rebuilt object would not keep.
 */
const stored = (): Profile => ({
  zeta: { deep: [1, { kept: true }] },
  goals: ['build strength', 'Muscle'],
  body: { weightKg: 84, bodyFat: { pct: 18 }, trainingAge: 'lifting on and off for about four years', heightCm: 178 },
  schedule: {
    daysPerWeek: 6,
    split: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'rest'],
    sessionBudget: { weekday: { minutes: 60, exercises: 6, sets: 4, warmup: 10 }, saturday: { minutes: 90, exercises: 7 } },
    note: 'Saturday is the long one.',
  },
  openIssues: [{ id: 'knee-pain-2026-09-01', text: 'Knee, pain.', severity: 3 }],
  holds: [{ id: 'hold-all-2026-09-02', text: 'Go easy.', level: 'light' }],
  availability: { awayUntil: '2026-10-20' },
});

const ids = (p: Profile) => JSON.stringify(p);

describe('answers from a stored profile', () => {
  it('starts every step at the stored value', () => {
    expect(answersFrom(stored())).toEqual({
      goals: ['build strength', 'Muscle'],
      experience: 'lifting on and off for about four years',
      days: 6,
      split: ['push', 'pull', 'legs', 'push', 'pull', 'legs'],
      minutes: 60,
      longDay: true,
      lastMinutes: 90,
      heightCm: 178,
      weightKg: 84,
      issues: [],
    });
  });

  it('starts at plain defaults with no profile', () => {
    expect(answersFrom(null)).toMatchObject({ goals: [], experience: null, days: 4, minutes: 60, longDay: false, heightCm: 170, weightKg: 70 });
  });

  it('shows a stored free-text goal and experience as options of their own, selected', () => {
    const a = answersFrom(stored());
    expect(goalOptions(a)).toEqual(['Strength', 'Muscle', 'Fat loss', 'build strength']);
    expect(a.goals.filter((g) => goalOptions(a).includes(g))).toEqual(['build strength', 'Muscle']);
    expect(experienceOptions(a)).toEqual(['New to lifting', 'Under a year', 'About a year', 'Several years', 'lifting on and off for about four years']);
    // A stored answer that is a button is not offered twice.
    expect(experienceOptions({ ...a, experience: 'About a year' })).toHaveLength(4);
  });

  it('counts a stored free-text goal toward the three', () => {
    expect(toggleGoal(['build strength', 'Muscle'], 'Strength')).toEqual(['build strength', 'Muscle', 'Strength']);
    expect(toggleGoal(['build strength', 'Muscle', 'Strength'], 'Fat loss')).toEqual(['Muscle', 'Strength', 'Fat loss']);
    expect(toggleGoal(['Muscle', 'Strength'], 'Muscle')).toEqual(['Strength']);
  });

  it('offers the splits for the days chosen, and keeps a stored split of their own as an option', () => {
    const mine = answersFrom({ ...stored(), schedule: { daysPerWeek: 4, split: ['push', 'pull', 'legs', 'full', 'rest', 'rest', 'rest'] } });
    expect(splitOptions(4, mine).map((o) => o.label)).toEqual(['Push, Pull, Legs, Full', 'Push, Pull, Legs, Push']);
    // Another day count shows its own, and coming back to the stored count restores the stored split.
    expect(splitOptions(5, mine).map((o) => o.label)).toEqual(['Push, Pull, Legs, Push, Pull']);
    expect(splitForDays(5, mine)).toEqual(['push', 'pull', 'legs', 'push', 'pull']);
    // Only the day types the planner narrows by: no upper, lower or full body.
    for (const d of [3, 4, 5, 6]) {
      expect(splitOptions(d, answersFrom(null)).flatMap((o) => o.days).every((t) => ['push', 'pull', 'legs'].includes(t))).toBe(true);
    }
    expect(splitForDays(4, mine)).toEqual(['push', 'pull', 'legs', 'full']);
  });

  it('shows a stored day count the picker does not offer', () => {
    expect(dayCounts(answersFrom(stored()))).toEqual([3, 4, 5, 6]);
    expect(dayCounts({ ...answersFrom(stored()), days: 7 })).toEqual([3, 4, 5, 6, 7]);
  });

  it('says the summary in the lifter’s words', () => {
    expect(readySummary(answersFrom(stored()))).toEqual([
      { label: 'Goals', value: 'build strength, Muscle' },
      { label: 'Experience', value: 'lifting on and off for about four years' },
      { label: 'Schedule', value: '6 days · Push, Pull, Legs ×2' },
      { label: 'Time', value: '60 min a day, last day 90' },
      { label: 'Body', value: '178 cm · 84 kg' },
      { label: 'Hurting', value: 'nothing' },
    ]);
    expect(readySummary(answersFrom(null))[0]).toEqual({ label: 'Goals', value: 'none picked' });
  });
});

describe('merging the answers into the stored profile', () => {
  it('with no taps, is the stored document, byte for byte', () => {
    const doc = stored();
    const initial = answersFrom(doc);
    expect(ids(mergeAnswers(doc, initial, { ...initial }))).toBe(ids(stored()));
  });

  it('with no taps, leaves a profile with values outside the steppers’ ranges as it is', () => {
    const doc: Profile = { body: { heightCm: 260, weightKg: 29 }, schedule: { daysPerWeek: 7, sessionBudget: { weekday: { minutes: 20 } } } };
    const initial = answersFrom(doc);
    expect(ids(mergeAnswers(doc, initial, { ...initial }))).toBe(ids(doc));
  });

  it('changing the days changes the days and the split, and nothing else', () => {
    const doc = stored();
    const initial = answersFrom(doc);
    const now = { ...initial, days: 4, split: splitForDays(4, initial) };
    const merged = mergeAnswers(doc, initial, now);

    const expected = stored();
    expected.schedule!.daysPerWeek = 4;
    expected.schedule!.split = ['push', 'pull', 'legs', 'push', 'rest', 'rest', 'rest'];
    expect(ids(merged)).toBe(ids(expected));
  });

  it('changing the time changes that budget, with the exercises that fit, and keeps the budget’s other keys', () => {
    const doc = stored();
    const initial = answersFrom(doc);
    const merged = mergeAnswers(doc, initial, { ...initial, minutes: 120 });
    expect(merged.schedule?.sessionBudget).toEqual({
      weekday: { minutes: 120, exercises: 8, sets: 4, warmup: 10 },
      saturday: { minutes: 90, exercises: 7 },
    });
    expect(merged.schedule?.split).toEqual(doc.schedule?.split);
  });

  it('drops the longer day to the same as the others when it is switched off', () => {
    const doc = stored();
    const initial = answersFrom(doc);
    const merged = mergeAnswers(doc, initial, { ...initial, longDay: false });
    expect(merged.schedule?.sessionBudget?.saturday).toMatchObject({ minutes: 60, exercises: 5 });
    expect(merged.schedule?.sessionBudget?.weekday).toEqual(doc.schedule?.sessionBudget?.weekday);
  });

  it('writes a changed goal list, and leaves the goals alone when only their order differs', () => {
    const doc = stored();
    const initial = answersFrom(doc);
    expect(mergeAnswers(doc, initial, { ...initial, goals: toggleGoal(initial.goals, 'Fat loss') }).goals).toEqual([
      'build strength',
      'Muscle',
      'Fat loss',
    ]);
    // Off and on again lands them in another order, which is not a change.
    const reordered = toggleGoal(toggleGoal(initial.goals, 'build strength'), 'build strength');
    expect(reordered).toEqual(['Muscle', 'build strength']);
    expect(ids(mergeAnswers(doc, initial, { ...initial, goals: reordered }))).toBe(ids(doc));
  });

  it('writes a changed experience, height and weight, in the keys they already have', () => {
    const doc = stored();
    const initial = answersFrom(doc);
    const merged = mergeAnswers(doc, initial, { ...initial, experience: 'Several years', heightCm: 180, weightKg: 82.5 });
    expect(Object.keys(merged.body!)).toEqual(Object.keys(doc.body!));
    expect(merged.body).toMatchObject({ trainingAge: 'Several years', heightCm: 180, weightKg: 82.5, bodyFat: { pct: 18 } });
    expect(merged.openIssues).toEqual(doc.openIssues);
    expect(merged.holds).toEqual(doc.holds);
    expect((merged as Record<string, unknown>).zeta).toEqual({ deep: [1, { kept: true }] });
  });

  it('does not change the stored document it was given', () => {
    const doc = stored();
    const initial = answersFrom(doc);
    mergeAnswers(doc, initial, { ...initial, days: 3, minutes: 90, weightKg: 80 });
    expect(ids(doc)).toBe(ids(stored()));
  });

  it('adds what hurts after the open issues already there, dated to the week told, and changes nothing else', () => {
    const doc = stored();
    const initial = answersFrom(doc);
    const now = { ...initial, issues: [{ area: 'Elbow', kind: 'Pain', note: 'on curls' }] };
    const merged = mergeAnswers(doc, initial, now, { today: '2026-10-14', week: 9 });

    const expected = stored();
    expected.openIssues = [
      ...(expected.openIssues ?? []),
      { id: 'elbow-pain-2026-10-14', reported: '2026-10-14', week: 9, fromWeek: 9, text: 'Elbow, pain. on curls' },
    ];
    expect(JSON.stringify(merged)).toBe(JSON.stringify(expected));
  });

  it('with no stored profile, writes every answer and nothing else', () => {
    const initial = answersFrom(null);
    const now = { ...initial, goals: ['Strength'], experience: 'Under a year' };
    expect(mergeAnswers(null, initial, now)).toEqual({
      goals: ['Strength'],
      body: { trainingAge: 'Under a year', heightCm: 170, weightKg: 70 },
      schedule: {
        daysPerWeek: 4,
        split: ['push', 'pull', 'legs', 'push', 'rest', 'rest', 'rest'],
        sessionBudget: { weekday: { minutes: 60, exercises: 5, sets: 3 }, saturday: { minutes: 60, exercises: 5, sets: 3 } },
      },
    });
  });
});
