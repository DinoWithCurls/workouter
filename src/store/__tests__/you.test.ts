import type { Profile } from '@/api/schema';

import { awayText, bodyweightRow, clearedCards, constraintCards, dayMonth, profileRows, titleFromId } from '../you';

/** A made-up profile in the shape the server keeps. */
const profile: Profile = {
  body: { heightCm: 180, weightKg: 80, trainingAge: 'two years' },
  goals: ['build strength', 'run a 10k'],
  schedule: {
    split: ['push', 'pull', 'legs', 'rest'],
    daysPerWeek: 3,
    sessionBudget: { weekday: { minutes: 60 }, saturday: { minutes: 90 } },
  },
  availability: { awayUntil: '2026-10-20' },
  holds: [
    { id: 'hold-legs', said: '2026-10-01', week: 6, level: 'light', scope: 'legs', text: 'Go easy on legs.', endsWhen: 'he says so' },
    { id: 'hold-all', said: '2026-10-03', text: 'No increases.' },
  ],
  openIssues: [
    {
      id: 'sore-shoulder-2026-10',
      reported: '2026-10-02',
      week: 6,
      text: 'Front of the right shoulder aches on pressing.',
      observedOn: ['seated_chest_press', 'not_a_movement'],
      handling: 'Hold pressing loads.',
      clearsWhen: 'Two sessions without the ache.',
    },
  ],
  retiredIssues: [
    { id: 'old-wrist', text: 'Wrist sore.', retired: '2026-09-01', why: 'It settled.' },
    { id: 'old-knee-2026-08', text: 'Knee.', retired: '2026-09-20' },
  ],
  excludedMovements: [{ patternId: 'deadlift', reason: 'Lower back.', prescribeInstead: 'chest_supported_row' }, { patternId: 'leg_press' }],
  deferredInPractice: { patternIds: ['leg_press', 'goblet_squat'] },
};

describe('dayMonth and titleFromId', () => {
  it('writes a date as the day and month', () => {
    expect(dayMonth('2026-08-27')).toBe('27 Aug');
    expect(dayMonth('2026-10-08T07:30:00Z')).toBe('8 Oct');
    expect(dayMonth('soon')).toBe('soon');
    expect(dayMonth(undefined)).toBe('');
  });

  it('turns an id into words, less its date', () => {
    expect(titleFromId('knee-and-achilles-2026-08')).toBe('Knee and achilles');
    expect(titleFromId('sore-shoulder-2026-10-02')).toBe('Sore shoulder');
    expect(titleFromId('old_wrist')).toBe('Old wrist');
  });
});

describe('constraintCards', () => {
  it('lists holds, then issues, then movements never planned, then the ones never first', () => {
    expect(constraintCards(profile).map((c) => `${c.kind}: ${c.title}`)).toEqual([
      'Hold: Go easy on legs.',
      'Hold: No increases.',
      'Issue: Sore shoulder',
      'Never planned: Deadlift',
      'Never planned: Leg Press',
      'Never first: Leg Press, Goblet Squat',
    ]);
  });

  it('says what the coach does with a hold, by its level, and when it ends', () => {
    const [light, plain] = constraintCards(profile);
    expect(light).toMatchObject({
      date: '1 Oct · week 6',
      lines: [
        { label: 'Affects', text: 'legs' },
        { label: 'The coach', text: 'Keeps them, one rung lighter' },
        { label: 'Ends when', text: 'he says so' },
      ],
    });
    // No level is a plain hold; no scope or end leaves those lines out.
    expect(plain).toMatchObject({ date: '3 Oct', lines: [{ label: 'The coach', text: 'Keeps them, adds no weight' }] });
  });

  it('gives an issue what it is, what it affects, how it is handled and when it clears', () => {
    expect(constraintCards(profile)[2]).toEqual({
      key: 'issue:sore-shoulder-2026-10',
      kind: 'Issue',
      date: '2 Oct · week 6',
      title: 'Sore shoulder',
      lines: [
        { label: 'What', text: 'Front of the right shoulder aches on pressing.' },
        { label: 'Affects', text: 'Seated Chest Press, not a movement' },
        { label: 'The coach', text: 'Hold pressing loads.' },
        { label: 'Clears when', text: 'Two sessions without the ache.' },
      ],
    });
  });

  it('says why a movement is never planned and what comes instead', () => {
    const cards = constraintCards(profile);
    expect(cards[3].lines).toEqual([
      { label: 'Why', text: 'Lower back.' },
      { label: 'Instead', text: 'Chest-Supported Row' },
    ]);
    expect(cards[4].lines).toEqual([]);
    expect(cards[5].lines).toEqual([{ label: 'The coach', text: 'Never puts these first in a session' }]);
  });

  it('is empty with no profile or nothing in it', () => {
    expect(constraintCards(undefined)).toEqual([]);
    expect(constraintCards({})).toEqual([]);
  });
});

describe('clearedCards', () => {
  it('lists what cleared, newest first, with when and why', () => {
    expect(clearedCards(profile)).toEqual([
      { key: 'cleared:old-knee-2026-08', kind: 'Cleared', date: '20 Sep', title: 'Old knee', lines: [{ label: 'What', text: 'Knee.' }] },
      {
        key: 'cleared:old-wrist',
        kind: 'Cleared',
        date: '1 Sep',
        title: 'Old wrist',
        lines: [
          { label: 'What', text: 'Wrist sore.' },
          { label: 'Why', text: 'It settled.' },
        ],
      },
    ]);
  });
});

describe('awayText', () => {
  it('says until when while away, and not set once that day has passed', () => {
    expect(awayText(profile, '2026-10-08')).toBe('Away until 20 Oct');
    expect(awayText(profile, '2026-10-20')).toBe('Away until 20 Oct');
    expect(awayText(profile, '2026-10-21')).toBe('Away · not set');
    expect(awayText({}, '2026-10-08')).toBe('Away · not set');
  });
});

describe('bodyweightRow', () => {
  const readings = {
    readings: [
      { kg: 79.5, measuredAt: '2026-10-08T07:00:00Z' },
      { kg: 80, measuredAt: '2026-10-01T07:00:00Z' },
      { kg: 80.4, measuredAt: '2026-09-24T07:00:00Z' },
      { kg: 81, measuredAt: '2026-09-17T07:00:00Z' },
    ],
  };

  it('shows the latest reading and the two before it', () => {
    expect(bodyweightRow(readings, profile)).toEqual({ kg: '79.5 kg', when: '8 Oct', before: ['80 kg · 1 Oct', '80.4 kg · 24 Sep'] });
  });

  it('falls back to the profile’s weight before any reading, and to nothing without one', () => {
    expect(bodyweightRow({ readings: [] }, profile)).toEqual({ kg: '80 kg', when: 'in your profile', before: [] });
    expect(bodyweightRow(undefined, {})).toBeNull();
  });
});

describe('profileRows', () => {
  it('shows height, training age, goals, schedule and time per day', () => {
    expect(profileRows(profile)).toEqual([
      { label: 'Height', value: '180 cm' },
      { label: 'Training age', value: 'Two years' },
      { label: 'Goals', value: 'Build strength\nRun a 10k' },
      { label: 'Schedule', value: '3 days · Push, Pull, Legs, Rest' },
      { label: 'Time per day', value: 'Weekday 60 min · Saturday 90 min' },
    ]);
  });

  it('leaves out what the profile doesn’t say', () => {
    expect(profileRows({ body: { heightCm: 170 } })).toEqual([{ label: 'Height', value: '170 cm' }]);
  });
});
