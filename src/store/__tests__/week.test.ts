import { sixDayPlan, validPlan } from '@/schema/__fixtures__/plan';
import { emptyWeekDraft, exerciseKey, type ExerciseDraft, type WeekDraft } from '@/store/log';

import {
  dayStats,
  dayStatus,
  dayTypeLabel,
  exerciseRow,
  initialDayNumber,
  missingFeel,
  resumeTarget,
  strip,
  unplannedDay,
  type ServerDay,
} from '../week';

/**
 * Week 3's fixture: day 1 is Lateral Raise (3 × 12-15, 5 kg, dumbbell) and Shrug;
 * day 2 Lat Pulldown; day 3 Leg Press and Plank (3 × 45s); day 5 one treadmill walk.
 */

const ex = (patch: Partial<ExerciseDraft>): ExerciseDraft => ({ sets: [], notes: '', ...patch });
const draft = (exercises: WeekDraft['exercises']): WeekDraft => ({ ...emptyWeekDraft(3), exercises });
const set = (weightKg: number, reps: number) => ({ weightKg, reps });
const done = ex({ outcome: 'completed' });

const day = (n: number) => validPlan.days.find((d) => d.dayNumber === n)!;

describe('initialDayNumber', () => {
  it('opens to day 1 when nothing has been logged yet', () => {
    expect(initialDayNumber(validPlan, emptyWeekDraft(3))).toBe(1);
  });

  it('opens to the first day that is not yet done, past one done in the middle', () => {
    const d = draft({ [exerciseKey(1, 0)]: done, [exerciseKey(1, 1)]: done, [exerciseKey(2, 0)]: done });
    expect(initialDayNumber(validPlan, d)).toBe(3);
  });

  it('falls back to the last day once everything is done', () => {
    const all = Object.fromEntries(
      validPlan.days.flatMap((dd) => dd.exercises.map((_, i) => [exerciseKey(dd.dayNumber, i), done])),
    );
    expect(initialDayNumber(validPlan, draft(all))).toBe(5);
  });

  it('is not special-cased at five days: a 6-day plan works the same way', () => {
    expect(initialDayNumber(sixDayPlan, draft({ [exerciseKey(1, 0)]: done }))).toBe(2);
  });
});

describe('dayStats and dayStatus', () => {
  it('counts the exercises before anything is in', () => {
    const s = dayStats(day(1), emptyWeekDraft(3));
    expect(s).toEqual({ done: 0, total: 2, started: false, progress: 0 });
    expect(dayStatus(s)).toBe('2 exercises');
  });

  it('is started by one set, and says how many are done', () => {
    const s = dayStats(day(1), draft({ [exerciseKey(1, 1)]: ex({ sets: [set(20, 10)] }) }));
    expect(s).toMatchObject({ done: 0, total: 2, started: true });
    expect(dayStatus(s)).toBe('0 of 2 done');
  });

  it('is started by an outcome alone, which also makes that exercise done', () => {
    const s = dayStats(day(1), draft({ [exerciseKey(1, 0)]: ex({ outcome: 'skipped' }) }));
    expect(s).toMatchObject({ done: 1, total: 2, started: true });
    expect(dayStatus(s)).toBe('1 of 2 done');
  });

  it('says done once every exercise is', () => {
    const s = dayStats(day(1), draft({ [exerciseKey(1, 0)]: done, [exerciseKey(1, 1)]: done }));
    expect(dayStatus(s)).toBe('done');
  });

  it('reads only its own day', () => {
    expect(dayStats(day(2), draft({ [exerciseKey(1, 0)]: done })).started).toBe(false);
  });
});

describe('dayTypeLabel', () => {
  it("names the type when it is known, from the server's type or the label", () => {
    expect(dayTypeLabel({ label: 'Legs, Core & Conditioning' })).toBe('Legs');
    expect(dayTypeLabel({ label: 'Upper', type: 'pull' })).toBe('Pull');
  });

  it("falls back to the label's first word", () => {
    expect(dayTypeLabel({ label: 'Shoulders & Traps' })).toBe('Shoulders');
    expect(dayTypeLabel({ label: 'Full Body + Conditioning' })).toBe('Full');
  });
});

describe('strip', () => {
  it("draws seven days, the plan's and then rest", () => {
    const tiles = strip(validPlan, emptyWeekDraft(3));
    expect(tiles.map((t) => t.state)).toEqual(['planned', 'planned', 'planned', 'planned', 'planned', 'rest', 'rest']);
    expect(tiles[5]).toEqual({ dayNumber: 6, label: 'Rest', state: 'rest', progress: 0, tint: 'neutral' });
    expect(tiles[2]).toMatchObject({ dayNumber: 3, label: 'Legs', tint: 'legs' });
  });

  it('shows done, and started with how far', () => {
    const tiles = strip(
      validPlan,
      draft({
        [exerciseKey(1, 0)]: done,
        [exerciseKey(2, 0)]: done,
        [exerciseKey(3, 0)]: ex({ sets: [set(60, 12), set(60, 12), set(60, 12)] }),
      }),
    );
    expect(tiles[0]).toMatchObject({ state: 'started', progress: 0.5 });
    expect(tiles[1]).toMatchObject({ state: 'done', progress: 1 });
    expect(tiles[2]).toMatchObject({ state: 'started', progress: 0.5 });
    expect(tiles[3]).toMatchObject({ state: 'planned', progress: 0 });
  });

  it('moves the bar with every set, not only with each exercise finished', () => {
    // Day 1 plans 3 + 3 sets.
    const one = strip(validPlan, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)] }) }));
    expect(one[0]).toMatchObject({ state: 'started', progress: 1 / 6 });
    const two = strip(validPlan, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)] }), [exerciseKey(1, 1)]: ex({ sets: [set(20, 12)] }) }));
    expect(two[0].progress).toBe(2 / 6);
  });

  it('counts extra sets no further than the plan, and an exercise ended early in full', () => {
    const extra = Array(5).fill(set(5, 15));
    expect(strip(validPlan, draft({ [exerciseKey(1, 0)]: ex({ sets: extra }) }))[0].progress).toBe(0.5);
    const ended = draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)], outcome: 'incomplete' }) });
    expect(strip(validPlan, ended)[0].progress).toBe(0.5);
  });

  it('is longer than seven only when the plan is', () => {
    const eight = { ...sixDayPlan, days: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ ...sixDayPlan.days[0], dayNumber: n })) };
    expect(strip(eight, emptyWeekDraft(1)).map((t) => t.state)).toEqual(Array(8).fill('planned'));
    expect(strip(sixDayPlan, emptyWeekDraft(1)).map((t) => t.state)).toEqual([...Array(6).fill('planned'), 'rest']);
  });
});

describe('a day with no plan on this phone', () => {
  /** A six-day split on the server: day 1 planned, 2 not, 3 being planned, 4 stopped, 5 planned and on its way. */
  const server: ServerDay[] = [
    { day: 1, type: 'push', label: 'Push', plan: 'ready' },
    { day: 2, type: 'pull', label: 'Pull', plan: 'none' },
    { day: 3, type: 'legs', label: 'Legs', plan: 'planning' },
    { day: 4, type: 'push', label: 'Push', plan: 'failed' },
    { day: 5, type: 'pull', label: 'Pull', plan: 'ready' },
    { day: 6, type: 'legs', label: 'Legs', plan: 'none' },
    { day: 7, type: 'rest', label: 'Rest', plan: 'none' },
  ];
  const dayOne = { ...sixDayPlan, days: sixDayPlan.days.slice(0, 1) };

  it("is one of the split's days while the server lists it, and rest past them", () => {
    expect(strip(dayOne, emptyWeekDraft(1), server).map((t) => [t.state, t.label, t.tint])).toEqual([
      ['planned', 'Push', 'push'],
      ['none', 'Pull', 'pull'],
      ['planning', 'Legs', 'legs'],
      ['failed', 'Push', 'push'],
      ['planned', 'Pull', 'pull'],
      ['none', 'Legs', 'legs'],
      ['rest', 'Rest', 'neutral'],
    ]);
  });

  it('says what is happening to it', () => {
    expect(unplannedDay(2, server)).toEqual({
      state: 'none',
      label: 'Pull',
      title: 'Day 2 · Pull',
      status: 'not planned',
      text: "Day 2 · Pull isn't planned yet.",
      tint: 'pull',
    });
    expect(unplannedDay(3, server)).toMatchObject({ status: 'planning', text: 'Being planned now. You can train another day meanwhile.' });
    expect(unplannedDay(4, server)).toMatchObject({ status: 'stopped', text: 'Planning this day stopped. Nothing is lost.' });
    expect(unplannedDay(5, server)).toMatchObject({ state: 'planned', status: '', text: "Getting this day's plan from the server." });
  });

  it("is rest on the server's rest days, with no server, and past its days", () => {
    const rest = { state: 'rest', title: 'Day 7 · Rest', status: '', text: 'Rest day. Nothing to plan or log.', tint: 'neutral' };
    expect(unplannedDay(7, server)).toMatchObject(rest);
    expect(unplannedDay(7)).toMatchObject(rest);
    expect(unplannedDay(7, server.slice(0, 6))).toMatchObject(rest);
    expect(unplannedDay(2)).toMatchObject({ state: 'rest', title: 'Day 2 · Rest' });
  });
});

describe('exerciseRow', () => {
  const lateral = day(1).exercises[0];

  it('before any set: the target, the load in its unit, a bead per planned set', () => {
    expect(exerciseRow(1, 0, lateral, emptyWeekDraft(3))).toEqual({
      name: 'Lateral Raise',
      sub: '3 × 12–15',
      load: { value: '5', unit: 'kg each' },
      beads: [false, false, false],
      done: false,
      live: false,
      setsDone: 0,
      planned: 3,
    });
  });

  it('with sets in: writes them out, fills their beads, and is the live row', () => {
    const row = exerciseRow(1, 0, lateral, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15), set(7.5, 12)] }) }));
    expect(row.sub).toBe('5×15  7.5×12');
    expect(row.beads).toEqual([true, true, false]);
    expect(row).toMatchObject({ live: true, done: false, setsDone: 2 });
  });

  it('writes three sets out in full', () => {
    const row = exerciseRow(1, 0, lateral, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15), set(5, 14), set(5, 13)] }) }));
    expect(row.sub).toBe('5×15  5×14  5×13');
  });

  it('past three sets, writes three and counts the rest; a bead per set up to six', () => {
    const sets = [set(5, 15), set(5, 15), set(5, 14), set(5, 13), set(5, 12), set(5, 12), set(5, 10)];
    const row = exerciseRow(1, 0, lateral, draft({ [exerciseKey(1, 0)]: ex({ sets }) }));
    expect(row.sub).toBe('5×15  5×15  5×14  +4');
    expect(row.beads).toEqual([true, true, true, true, true, true]);
    expect(row).toMatchObject({ done: true, live: false });
  });

  it('an outcome makes it done and not live, sets or not', () => {
    const row = exerciseRow(1, 0, lateral, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)], outcome: 'incomplete' }) }));
    expect(row).toMatchObject({ done: true, live: false });
  });

  it('a timed hold has no load', () => {
    const plank = day(3).exercises[1];
    const row = exerciseRow(3, 1, plank, draft({ [exerciseKey(3, 1)]: ex({ sets: [{ weightKg: 0, reps: 45 }] }) }));
    expect(row.load).toBeNull();
    expect(row.sub).toBe('45s');
  });

  it('follows equipment changed on Logging', () => {
    const row = exerciseRow(1, 0, lateral, draft({ [exerciseKey(1, 0)]: ex({ implement: 'pin_stack' }) }));
    expect(row.load).toEqual({ value: '5', unit: 'kg' });
  });
});

describe('resumeTarget', () => {
  it('is the first exercise not done, on the set after the last one in', () => {
    expect(resumeTarget(day(1), emptyWeekDraft(3))).toEqual({ exerciseIndex: 0, name: 'Lateral Raise', set: 1 });
    const d = draft({ [exerciseKey(1, 0)]: done, [exerciseKey(1, 1)]: ex({ sets: [set(20, 12)] }) });
    expect(resumeTarget(day(1), d)).toEqual({ exerciseIndex: 1, name: 'Shrug', set: 2 });
  });

  it('skips a done exercise even when it comes first', () => {
    const d = draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15), set(5, 15), set(5, 15)] }) });
    expect(resumeTarget(day(1), d)?.exerciseIndex).toBe(1);
  });

  it('is null once the day is done', () => {
    expect(resumeTarget(day(1), draft({ [exerciseKey(1, 0)]: done, [exerciseKey(1, 1)]: done }))).toBeNull();
  });
});

describe('missingFeel', () => {
  const three = [set(5, 15), set(5, 15), set(5, 15)];

  it('names the exercises with sets and no How it felt once the day is done, and goes to the first', () => {
    const d = draft({ [exerciseKey(1, 0)]: ex({ sets: three }), [exerciseKey(1, 1)]: ex({ sets: three }) });
    expect(missingFeel(validPlan, d, 1)).toEqual({
      text: 'How it felt is missing on Lateral Raise and Shrug. The next plan is built from it.',
      cta: 'Go to Lateral Raise',
      exerciseIndex: 0,
    });
  });

  it('leaves out an exercise that has its answer, and one with no sets', () => {
    const d = draft({ [exerciseKey(1, 0)]: ex({ sets: three, difficulty: 'hard' }), [exerciseKey(1, 1)]: ex({ sets: three }) });
    expect(missingFeel(validPlan, d, 1)).toMatchObject({ cta: 'Go to Shrug', exerciseIndex: 1 });
    const skipped = draft({ [exerciseKey(1, 0)]: ex({ sets: three, difficulty: 'hard' }), [exerciseKey(1, 1)]: ex({ outcome: 'skipped' }) });
    expect(missingFeel(validPlan, skipped, 1)).toBeNull();
  });

  it('waits until the day is done', () => {
    expect(missingFeel(validPlan, draft({ [exerciseKey(1, 0)]: ex({ sets: three }) }), 1)).toBeNull();
  });

  it('reads only its own day', () => {
    const d = draft({ [exerciseKey(2, 0)]: ex({ sets: three }), [exerciseKey(1, 0)]: done, [exerciseKey(1, 1)]: done });
    expect(missingFeel(validPlan, d, 1)).toBeNull();
    expect(missingFeel(validPlan, d, 2)?.cta).toBe('Go to Lat Pulldown');
  });
});
