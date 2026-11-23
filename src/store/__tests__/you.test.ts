import type { Profile } from '@/api/schema';

import { ApiError } from '@/api/client';

import { alwaysCards, awayNow, awayText, budgetDays, clearedCards, dayMonth, nameOf, profileRows, rightNowCards, saveFailure, titleFromId } from '../you';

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

describe('rightNowCards and alwaysCards', () => {
  const titles = (cards: { kind: string; title: string }[]) => cards.map((c) => `${c.kind}: ${c.title}`);

  it('lists holds, then issues, as right now', () => {
    expect(titles(rightNowCards(profile))).toEqual(['Hold: Go easy on legs.', 'Hold: No increases.', 'Issue: Sore shoulder']);
  });

  it('lists movements never planned, then the ones never put first, as always', () => {
    expect(titles(alwaysCards(profile))).toEqual([
      'Never planned: Deadlift',
      'Never planned: Leg Press',
      'Never first: Leg Press, Goblet Squat',
    ]);
  });

  it('says an issue the coach has not looked at yet is worked out at the next plan', () => {
    const fresh: Profile = { openIssues: [{ id: 'knee-pain-2026-10-14', reported: '2026-10-14', week: 7, fromWeek: 7, text: 'Knee, pain.' }] };
    expect(rightNowCards(fresh)[0].lines).toEqual([
      { label: 'What', text: 'Knee, pain.' },
      { label: 'Affects', text: 'worked out at the next plan' },
    ]);
    // Once it names movements, or load patterns, that is what it says.
    expect(rightNowCards({ openIssues: [{ ...fresh.openIssues![0], observedOn: ['seated_chest_press'] }] })[0].lines[1]).toEqual({ label: 'Affects', text: 'Seated Chest Press' });
    expect(rightNowCards({ openIssues: [{ ...fresh.openIssues![0], loadPatterns: ['squat'] }] })[0].lines.map((l) => l.label)).toEqual(['What']);
  });

  it('names the movements a hold covers, and says the scope when it names none', () => {
    const hold = { id: 'hold-x', text: 'Easy.', scope: 'patterns', level: 'light' };
    expect(rightNowCards({ holds: [{ ...hold, movements: ['deadlift', 'leg_press'] }] })[0].lines[0]).toEqual({ label: 'Affects', text: 'Deadlift, Leg Press' });
    expect(rightNowCards({ holds: [hold] })[0].lines[0]).toEqual({ label: 'Affects', text: 'patterns' });
  });

  it('says what the coach does with a hold, by its level, and when it ends', () => {
    const [light, plain] = rightNowCards(profile);
    expect(light).toMatchObject({
      date: '1 Oct · week 6',
      target: { kind: 'hold', id: 'hold-legs' },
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
    expect(rightNowCards(profile)[2]).toEqual({
      key: 'issue:sore-shoulder-2026-10',
      kind: 'Issue',
      date: '2 Oct · week 6',
      title: 'Sore shoulder',
      target: { kind: 'issue', id: 'sore-shoulder-2026-10' },
      lines: [
        { label: 'What', text: 'Front of the right shoulder aches on pressing.' },
        { label: 'Affects', text: 'Seated Chest Press, not a movement' },
        { label: 'The coach', text: 'Hold pressing loads.' },
        { label: 'Clears when', text: 'Two sessions without the ache.' },
      ],
    });
  });

  it('says why a movement is never planned and what comes instead; never first has no target', () => {
    const cards = alwaysCards(profile);
    expect(cards[0]).toMatchObject({ target: { kind: 'excluded', id: 'deadlift' } });
    expect(cards[0].lines).toEqual([
      { label: 'Why', text: 'Lower back.' },
      { label: 'Instead', text: 'Chest-Supported Row' },
    ]);
    expect(cards[1].lines).toEqual([]);
    expect(cards[2].lines).toEqual([{ label: 'The coach', text: 'Never puts these first in a session' }]);
    expect(cards[2].target).toBeUndefined();
  });

  it('names a movement from the server’s names first, then the library, then its id', () => {
    const names = { deadlift: 'Conventional deadlift', mystery_lift: 'Mystery lift' };
    expect(nameOf('deadlift', names)).toBe('Conventional deadlift');
    expect(nameOf('deadlift')).toBe('Deadlift');
    expect(nameOf('not_a_movement', names)).toBe('not a movement');
    expect(alwaysCards(profile, names)[0].title).toBe('Conventional deadlift');
    expect(rightNowCards(profile, { not_a_movement: 'Mystery lift' })[2].lines[1].text).toBe('Seated Chest Press, Mystery lift');
  });

  it('are empty with no profile or nothing in it', () => {
    for (const f of [rightNowCards, alwaysCards]) {
      expect(f(undefined)).toEqual([]);
      expect(f({})).toEqual([]);
    }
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

describe('awayText and awayNow', () => {
  it('says until when while away, and not set once that day has passed', () => {
    expect(awayText(profile, '2026-10-08')).toBe('Away until 20 Oct');
    expect(awayText(profile, '2026-10-20')).toBe('Away until 20 Oct');
    expect(awayText(profile, '2026-10-21')).toBe('Away · not set');
    expect(awayText({}, '2026-10-08')).toBe('Away · not set');
  });

  it('gives the day and note while away, and null after', () => {
    const withNote: Profile = { availability: { awayUntil: '2026-10-20', note: 'Holiday' } };
    expect(awayNow(withNote, '2026-10-08')).toEqual({ until: '2026-10-20', note: 'Holiday' });
    expect(awayNow(profile, '2026-10-08')).toEqual({ until: '2026-10-20', note: '' });
    expect(awayNow(withNote, '2026-10-21')).toBeNull();
  });
});

describe('profileRows', () => {
  it('shows bodyweight, height, training age, goals, then days, split and time per day, all of them editable', () => {
    expect(profileRows(profile)).toEqual([
      { key: 'weight', label: 'Bodyweight', value: '80 kg', editable: true },
      { key: 'height', label: 'Height', value: '180 cm', editable: true },
      { key: 'trainingAge', label: 'Training age', value: 'Two years', editable: true },
      { key: 'goals', label: 'Goals', value: 'Build strength\nRun a 10k', editable: true },
      { key: 'days', label: 'Days per week', value: '3', editable: true },
      { key: 'split', label: 'Split', value: 'Push, Pull, Legs, Rest', editable: true },
      { key: 'budget', label: 'Time per day', value: 'Weekday 60 min · Saturday 90 min', editable: true },
    ]);
  });

  it('writes a weight with a decimal as it is', () => {
    expect(profileRows({ body: { weightKg: 90.5 } })[0]).toEqual({ key: 'weight', label: 'Bodyweight', value: '90.5 kg', editable: true });
  });

  it('keeps an empty field to fill in, but leaves out schedule rows the profile doesn’t have', () => {
    expect(profileRows({ body: { heightCm: 170 } }).map((r) => [r.key, r.value])).toEqual([
      ['weight', ''],
      ['height', '170 cm'],
      ['trainingAge', ''],
      ['goals', ''],
    ]);
  });

  it('counts the training days in the split when the profile gives no number', () => {
    expect(profileRows({ schedule: { split: ['push', 'rest', 'pull'] } }).find((r) => r.key === 'days')?.value).toBe('2');
  });

  it('lists the days that have a time, as the budget keeps them', () => {
    expect(budgetDays(profile)).toEqual([
      { day: 'weekday', minutes: 60 },
      { day: 'saturday', minutes: 90 },
    ]);
    expect(budgetDays({ schedule: { sessionBudget: { sunday: {} } } })).toEqual([]);
  });
});

describe('saveFailure', () => {
  it('gives the server’s words for a refusal it explained', () => {
    for (const status of [400, 413, 422]) {
      expect(saveFailure(new ApiError(status, 'x', 'Today’s request would be too big.'))).toBe('Today’s request would be too big.');
    }
  });

  it('says nothing was saved when there is no connection or the server failed', () => {
    expect(saveFailure(new ApiError(0, 'offline', 'Network request failed'))).toBe('Can’t reach the server, so nothing was saved.');
    expect(saveFailure(new ApiError(503, 'http_503', 'Service Unavailable'))).toMatch(/nothing was saved/);
  });

  it('says the server does not know the phone when it answered 401', () => {
    expect(saveFailure(new ApiError(401, 'unauthorized', 'missing or wrong bearer token'))).toBe(
      "This app is set up for another phone, so nothing was saved.",
    );
  });

  it('passes on a plain error’s message', () => {
    expect(saveFailure(new Error('That issue is no longer in your profile.'))).toBe('That issue is no longer in your profile.');
  });
});
