import type { Profile } from '@/api/schema';

import {
  addDays,
  allowMovement,
  clearAway,
  clearIssue,
  daysBetween,
  editHold,
  editIssue,
  EntryGone,
  goalsFromText,
  localDate,
  setAway,
  setGoals,
  setHeight,
  setTrainingAge,
  setWeight,
} from '../profile-edit';

/**
 * A made-up stored profile, with keys the app has no schema for at every level, as
 * the real one has: an edit must send all of them back as they came.
 */
const stored = (): Profile => ({
  version: 7,
  body: { heightCm: 180, weightKg: 80, trainingAge: 'two years', bodyFat: { pct: 18, measuredOn: '2026-09-01' } },
  goals: ['build strength', 'run a 10k'],
  schedule: {
    split: ['push', 'pull', 'legs', 'rest'],
    daysPerWeek: 3,
    sessionBudget: { weekday: { minutes: 60, warmup: 10 }, saturday: { minutes: 90, warmup: 15 } },
    preferredTime: 'evening',
  },
  availability: { awayUntil: '2026-10-20', note: 'Holiday', reachable: true },
  holds: [
    { id: 'hold-a', text: 'No increases.', level: 'hold', endsWhen: 'he says so', origin: { by: 'user', week: 5 } },
    { id: 'hold-b', text: 'Go easy on legs.', level: 'light', source: 'chat' },
  ],
  openIssues: [
    { id: 'shoulder', text: 'Shoulder aches.', clearsWhen: 'Two sessions without it.', observedOn: ['seated_chest_press'], severity: { score: 3 } },
    { id: 'knee', text: 'Knee clicks.', reported: '2026-10-01', extra: [1, 2] },
  ],
  retiredIssues: [{ id: 'wrist', text: 'Wrist sore.', retired: '2026-09-01', why: 'It settled.', note: { kept: true } }],
  excludedMovements: [
    { patternId: 'deadlift', reason: 'Lower back.', since: { week: 2 } },
    { patternId: 'leg_press', reason: 'Knee.' },
  ],
  deferredInPractice: { patternIds: ['goblet_squat'], handling: 'Never first.', why: 'Warm-up' },
  riskNotes: { medical: ['kept as is'] },
});

const json = (v: unknown) => JSON.stringify(v);

/** Everything in `after` except the top-level keys named, which must equal `before`'s byte for byte. */
function expectOnlyChanged(before: Profile, after: Profile, ...keys: string[]) {
  const rest = (d: Profile) => Object.fromEntries(Object.entries(d).filter(([k]) => !keys.includes(k)));
  expect(json(rest(after))).toBe(json(rest(before)));
}

describe('editIssue', () => {
  it('changes the issue’s text and when it clears, and nothing else', () => {
    const before = stored();
    const frozen = json(before);
    const after = editIssue(before, 'shoulder', { text: 'Right shoulder aches on pressing.', clearsWhen: 'Pain free for a week.' });
    expect(after.openIssues![0]).toEqual({
      id: 'shoulder',
      text: 'Right shoulder aches on pressing.',
      clearsWhen: 'Pain free for a week.',
      observedOn: ['seated_chest_press'],
      severity: { score: 3 },
    });
    // The other issue and every other key come back identical, key order and all.
    expect(json(after.openIssues![1])).toBe(json(before.openIssues![1]));
    expectOnlyChanged(before, after, 'openIssues');
    expect(json(before)).toBe(frozen);
  });

  it('adds a clearsWhen the issue didn’t have, after its other keys', () => {
    const after = editIssue(stored(), 'knee', { text: 'Knee clicks.', clearsWhen: 'No clicking for two weeks.' });
    expect(json(after.openIssues![1])).toBe(
      json({ id: 'knee', text: 'Knee clicks.', reported: '2026-10-01', extra: [1, 2], clearsWhen: 'No clicking for two weeks.' }),
    );
  });

  it('removes clearsWhen when it is left blank, and trims what it keeps', () => {
    const after = editIssue(stored(), 'shoulder', { text: '  Shoulder aches.  ', clearsWhen: '   ' });
    expect(after.openIssues![0]).not.toHaveProperty('clearsWhen');
    expect(after.openIssues![0].text).toBe('Shoulder aches.');
  });

  it('returns the issue itself when nothing changed', () => {
    const before = stored();
    const after = editIssue(before, 'shoulder', { text: 'Shoulder aches.', clearsWhen: 'Two sessions without it.' });
    expect(after.openIssues![0]).toBe(before.openIssues![0]);
  });

  it('refuses an empty text and an issue that is gone', () => {
    expect(() => editIssue(stored(), 'shoulder', { text: '  ', clearsWhen: '' })).toThrow('Say what it is first.');
    expect(() => editIssue(stored(), 'gone', { text: 'x', clearsWhen: '' })).toThrow(EntryGone);
    expect(() => editIssue(stored(), 'gone', { text: 'x', clearsWhen: '' })).toThrow('That issue is no longer in your profile.');
  });
});

describe('clearIssue', () => {
  it('moves the issue to the end of retiredIssues with all its fields, the day and the reason', () => {
    const before = stored();
    const after = clearIssue(before, 'shoulder', '2026-10-11', 'Two sessions without it.');
    expect(after.openIssues!.map((i) => i.id)).toEqual(['knee']);
    expect(after.retiredIssues!.map((i) => i.id)).toEqual(['wrist', 'shoulder']);
    expect(after.retiredIssues![1]).toEqual({
      id: 'shoulder',
      text: 'Shoulder aches.',
      clearsWhen: 'Two sessions without it.',
      observedOn: ['seated_chest_press'],
      severity: { score: 3 },
      retired: '2026-10-11',
      why: 'Two sessions without it.',
    });
    // What was already retired, and the issue left open, are untouched.
    expect(json(after.retiredIssues![0])).toBe(json(before.retiredIssues![0]));
    expect(json(after.openIssues![0])).toBe(json(before.openIssues![1]));
    expectOnlyChanged(before, after, 'openIssues', 'retiredIssues');
  });

  it('leaves why out when none is given or it is blank', () => {
    expect(clearIssue(stored(), 'knee', '2026-10-11').retiredIssues![1]).toEqual({
      id: 'knee',
      text: 'Knee clicks.',
      reported: '2026-10-01',
      extra: [1, 2],
      retired: '2026-10-11',
    });
    expect(clearIssue(stored(), 'knee', '2026-10-11', '  ').retiredIssues![1]).not.toHaveProperty('why');
  });

  it('starts retiredIssues when the profile has none, and leaves openIssues empty when it was the last', () => {
    const doc = stored();
    delete doc.retiredIssues;
    doc.openIssues = [doc.openIssues![1]];
    const after = clearIssue(doc, 'knee', '2026-10-11');
    expect(after.openIssues).toEqual([]);
    expect(after.retiredIssues).toHaveLength(1);
  });

  it('refuses an issue that is gone', () => {
    expect(() => clearIssue(stored(), 'gone', '2026-10-11')).toThrow(EntryGone);
  });
});

describe('editHold', () => {
  it('changes the hold’s text and when it ends, and nothing else', () => {
    const before = stored();
    const after = editHold(before, 'hold-a', { text: 'No increases for now.', endsWhen: 'After the trip.' });
    expect(after.holds![0]).toEqual({
      id: 'hold-a',
      text: 'No increases for now.',
      level: 'hold',
      endsWhen: 'After the trip.',
      origin: { by: 'user', week: 5 },
    });
    expect(json(after.holds![1])).toBe(json(before.holds![1]));
    expectOnlyChanged(before, after, 'holds');
  });

  it('removes endsWhen when blank, adds it to a hold that had none, refuses a missing hold', () => {
    expect(editHold(stored(), 'hold-a', { text: 'No increases.', endsWhen: '' }).holds![0]).not.toHaveProperty('endsWhen');
    expect(editHold(stored(), 'hold-b', { text: 'Go easy on legs.', endsWhen: 'Next month.' }).holds![1]).toMatchObject({
      endsWhen: 'Next month.',
      source: 'chat',
    });
    expect(() => editHold(stored(), 'gone', { text: 'x', endsWhen: '' })).toThrow('That hold is no longer in your profile.');
    expect(() => editHold(stored(), 'hold-a', { text: '', endsWhen: '' })).toThrow('Say what it is first.');
  });
});

describe('allowMovement', () => {
  it('removes just that movement from the never-planned list', () => {
    const before = stored();
    const after = allowMovement(before, 'deadlift');
    expect(after.excludedMovements).toEqual([{ patternId: 'leg_press', reason: 'Knee.' }]);
    expect(json(after.excludedMovements![0])).toBe(json(before.excludedMovements![1]));
    expectOnlyChanged(before, after, 'excludedMovements');
    // Never first is its own list and stays.
    expect(after.deferredInPractice).toEqual(before.deferredInPractice);
  });

  it('refuses a movement that is not on the list', () => {
    expect(() => allowMovement(stored(), 'squat')).toThrow('That movement is no longer in your profile.');
  });
});

describe('setAway and clearAway', () => {
  it('sets the day and the note, keeping other availability keys', () => {
    const before = stored();
    const after = setAway(before, '2026-10-25', 'Work trip');
    expect(after.availability).toEqual({ awayUntil: '2026-10-25', note: 'Work trip', reachable: true });
    expectOnlyChanged(before, after, 'availability');
  });

  it('adds availability when there was none, and drops an old note when no note is given', () => {
    const none = stored();
    delete none.availability;
    expect(setAway(none, '2026-10-25', '  ').availability).toEqual({ awayUntil: '2026-10-25' });
    expect(setAway(stored(), '2026-10-25', '').availability).toEqual({ awayUntil: '2026-10-25', reachable: true });
  });

  it('clears the day and the note, and keeps what else availability holds', () => {
    const before = stored();
    const after = clearAway(before);
    expect(after.availability).toEqual({ reachable: true });
    expectOnlyChanged(before, after, 'availability');
  });

  it('removes availability itself when nothing else is in it', () => {
    const doc = stored();
    doc.availability = { awayUntil: '2026-10-20', note: 'Holiday' };
    const after = clearAway(doc);
    expect(after).not.toHaveProperty('availability');
    expectOnlyChanged(doc, after, 'availability');
  });

  it('does nothing when there is no availability', () => {
    const doc = stored();
    delete doc.availability;
    expect(clearAway(doc)).toBe(doc);
  });
});

describe('the profile fields', () => {
  it('sets the weight with a decimal, keeping the rest of body', () => {
    const before = stored();
    const after = setWeight(before, 80.5);
    expect(after.body).toEqual({ ...before.body, weightKg: 80.5 });
    expect(json(after.body)).toBe(json({ ...before.body, weightKg: 80.5 }));
    expectOnlyChanged(before, after, 'body');
  });

  it('sets the height, and builds body when there is none', () => {
    expect(setHeight(stored(), 183).body).toMatchObject({ heightCm: 183, weightKg: 80 });
    expect(setHeight({}, 183)).toEqual({ body: { heightCm: 183 } });
  });

  it('sets the training age as written, and removes it when blank', () => {
    expect(setTrainingAge(stored(), '  three years ').body?.trainingAge).toBe('three years');
    const after = setTrainingAge(stored(), '');
    expect(after.body).not.toHaveProperty('trainingAge');
    expect(after.body).toMatchObject({ weightKg: 80, bodyFat: { pct: 18 } });
  });

  it('splits goals on lines, trims them and drops blank ones', () => {
    expect(goalsFromText('  build strength \n\nrun a 10k\r\n   \nlose 3 kg')).toEqual(['build strength', 'run a 10k', 'lose 3 kg']);
    const before = stored();
    const after = setGoals(before, 'get stronger\n\n  run a 5k  ');
    expect(after.goals).toEqual(['get stronger', 'run a 5k']);
    expectOnlyChanged(before, after, 'goals');
    expect(setGoals(before, ' \n ').goals).toEqual([]);
  });

  it('never modifies the document it was given', () => {
    const before = stored();
    const frozen = json(before);
    setWeight(before, 70);
    setGoals(before, 'x');
    setAway(before, '2026-12-01', 'x');
    clearAway(before);
    clearIssue(before, 'shoulder', '2026-10-11', 'x');
    allowMovement(before, 'deadlift');
    expect(json(before)).toBe(frozen);
  });
});

describe('dates', () => {
  it('writes a date on the phone’s calendar', () => {
    expect(localDate(new Date(2026, 9, 5, 23, 59))).toBe('2026-10-05');
    expect(localDate(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
  });

  it('counts forward over month and year ends', () => {
    expect(addDays('2026-10-11', 7)).toBe('2026-10-18');
    expect(addDays('2026-10-30', 3)).toBe('2026-11-02');
    expect(addDays('2026-12-30', 60)).toBe('2027-02-28');
  });

  it('counts the days between two dates, across a clock change', () => {
    expect(daysBetween('2026-10-11', '2026-10-18')).toBe(7);
    expect(daysBetween('2026-10-24', '2026-11-02')).toBe(9);
    expect(daysBetween('2026-10-11', '2026-10-11')).toBe(0);
    expect(daysBetween('2026-10-18', '2026-10-11')).toBe(-7);
  });
});
