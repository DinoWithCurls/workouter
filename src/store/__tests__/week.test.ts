import { sixDayPlan, validPlan } from '@/schema/__fixtures__/plan';
import { addOffPlan, dayItems, emptyWeekDraft, exerciseKey, type ExerciseDraft, type WeekDraft } from '@/store/log';

import {
  canReplan,
  dayStats,
  dayStatus,
  dayTypeLabel,
  endDayText,
  exerciseRow,
  hasSets,
  initialDayNumber,
  missingFeel,
  resumeTarget,
  dayStripTiles,
  unplannedDay,
  weekDone,
  type ServerDay,
} from '../week';

/**
 * Week 3's fixture: day 1 is Lateral Raise (3 × 12-15, 5 kg, dumbbell) and Shrug;
 * day 2 Lat Pulldown; day 3 Leg Press and Plank (3 × 45s); day 4 Seated Chest Press;
 * day 5 one treadmill walk.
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

  it('opens to day 1 on a week with nothing planned yet', () => {
    expect(initialDayNumber({ ...validPlan, days: [] }, emptyWeekDraft(3))).toBe(1);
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
    expect(dayStatus({ ...s, total: 1 })).toBe('1 exercise');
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

describe('dayStripTiles', () => {
  it("draws seven days, the plan's and then rest", () => {
    const tiles = dayStripTiles(validPlan, emptyWeekDraft(3));
    expect(tiles.map((t) => t.state)).toEqual(['planned', 'planned', 'planned', 'planned', 'planned', 'rest', 'rest']);
    expect(tiles[5]).toEqual({ dayNumber: 6, label: 'Rest', state: 'rest', progress: 0, tint: 'neutral' });
    expect(tiles[2]).toMatchObject({ dayNumber: 3, label: 'Legs', tint: 'legs' });
  });

  it('shows done, and started with how far', () => {
    const tiles = dayStripTiles(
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
    const one = dayStripTiles(validPlan, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)] }) }));
    expect(one[0]).toMatchObject({ state: 'started', progress: 1 / 6 });
    const two = dayStripTiles(validPlan, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)] }), [exerciseKey(1, 1)]: ex({ sets: [set(20, 12)] }) }));
    expect(two[0].progress).toBe(2 / 6);
  });

  it('counts extra sets no further than the plan, and an exercise ended early in full', () => {
    const extra = Array(5).fill(set(5, 15));
    expect(dayStripTiles(validPlan, draft({ [exerciseKey(1, 0)]: ex({ sets: extra }) }))[0].progress).toBe(0.5);
    const ended = draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)], outcome: 'incomplete' }) });
    expect(dayStripTiles(validPlan, ended)[0].progress).toBe(0.5);
  });

  it('is longer than seven only when the plan is', () => {
    const eight = { ...sixDayPlan, days: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ ...sixDayPlan.days[0], dayNumber: n })) };
    expect(dayStripTiles(eight, emptyWeekDraft(1)).map((t) => t.state)).toEqual(Array(8).fill('planned'));
    expect(dayStripTiles(sixDayPlan, emptyWeekDraft(1)).map((t) => t.state)).toEqual([...Array(6).fill('planned'), 'rest']);
  });
});

describe('a day with no plan on this phone', () => {
  /** A six-day split on the server: day 1 planned, 2 not, 3 being planned, 4 stopped, 5 planned and on its way, 6 not. */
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
    expect(dayStripTiles(dayOne, emptyWeekDraft(1), server).map((t) => [t.state, t.label, t.tint])).toEqual([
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

/** The row for item `i` of a day, as Week draws it. */
const rowOf = (n: number, i: number, d: WeekDraft) => {
  const items = dayItems(day(n), d);
  return exerciseRow(n, items[i], items, d);
};

describe('exerciseRow', () => {

  it('before any set: the target, the load in its unit, a bead per planned set', () => {
    expect(rowOf(1, 0, emptyWeekDraft(3))).toEqual({
      name: 'Lateral Raise',
      sub: '3 × 12–15',
      load: { value: '5', unit: 'kg each' },
      beads: [false, false, false],
      done: false,
      live: false,
      setsDone: 0,
      planned: 3,
      kind: 'planned',
      opens: 0,
    });
  });

  it('with sets in: writes them out, fills their beads, and is the live row', () => {
    const row = rowOf(1, 0, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15), set(7.5, 12)] }) }));
    expect(row.sub).toBe('5×15  7.5×12');
    expect(row.beads).toEqual([true, true, false]);
    expect(row).toMatchObject({ live: true, done: false, setsDone: 2 });
  });

  it('on an ended day, says an exercise with no sets was skipped and one with some could not be finished', () => {
    expect(rowOf(1, 0, draft({ [exerciseKey(1, 0)]: ex({ outcome: 'skipped' }) })).sub).toBe('skipped');
    expect(rowOf(1, 0, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)], outcome: 'incomplete' }) })).sub).toBe(
      '5×15 · couldn’t finish',
    );
    expect(rowOf(1, 0, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)], outcome: 'completed' }) })).sub).toBe('5×15');
  });

  it('writes three sets out in full', () => {
    const row = rowOf(1, 0, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15), set(5, 14), set(5, 13)] }) }));
    expect(row.sub).toBe('5×15  5×14  5×13');
  });

  it('past three sets, writes three and counts the rest; a bead per set up to six', () => {
    const sets = [set(5, 15), set(5, 15), set(5, 14), set(5, 13), set(5, 12), set(5, 12), set(5, 10)];
    const row = rowOf(1, 0, draft({ [exerciseKey(1, 0)]: ex({ sets }) }));
    expect(row.sub).toBe('5×15  5×15  5×14  +4');
    expect(row.beads).toEqual([true, true, true, true, true, true]);
    expect(row).toMatchObject({ done: true, live: false });
  });

  it('an outcome makes it done and not live, sets or not', () => {
    const row = rowOf(1, 0, draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)], outcome: 'incomplete' }) }));
    expect(row).toMatchObject({ done: true, live: false });
  });

  it('a timed hold has no load', () => {
    const row = rowOf(3, 1, draft({ [exerciseKey(3, 1)]: ex({ sets: [{ weightKg: 0, reps: 45 }] }) }));
    expect(row.load).toBeNull();
    expect(row.sub).toBe('45s');
  });

  it('follows equipment changed on Logging', () => {
    const row = rowOf(1, 0, draft({ [exerciseKey(1, 0)]: ex({ implement: 'pin_stack' }) }));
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

describe('a day with off-plan work', () => {
  // Day 1: Lateral Raise (3 sets), Shrug (3 sets); Face Pull added, Cable Crunch in place of Shrug.
  const base = addOffPlan(addOffPlan(emptyWeekDraft(3), 1, { patternId: 'face_pull', startWeightKg: 15 }), 1, {
    patternId: 'cable_crunch',
    implement: 'pin_stack',
    insteadOf: 1,
  });
  const withSets = (exercises: WeekDraft['exercises']): WeekDraft => ({ ...base, exercises });

  it('counts what replaced a swapped exercise, not the exercise', () => {
    const d = withSets({ [exerciseKey(1, 'x2')]: ex({ sets: [set(20, 15)] }) });
    expect(dayStats(day(1), d)).toEqual({ done: 1, total: 3, started: true, progress: 1 / 5 });
    expect(dayStatus(dayStats(day(1), d))).toBe('1 of 3 done');
  });

  it('a swapped row is struck: no load, no beads, and it opens what replaced it', () => {
    expect(rowOf(1, 1, base)).toEqual({
      name: 'Shrug',
      kind: 'swapped',
      sub: 'swapped for Cable Crunch',
      load: null,
      beads: [],
      done: true,
      live: false,
      setsDone: 0,
      planned: 3,
      opens: 3,
    });
  });

  it('an off-plan row says so, what it replaced, and its sets; one bead before any', () => {
    expect(rowOf(1, 2, base)).toMatchObject({ kind: 'offPlan', sub: 'off-plan', load: { value: '15', unit: 'kg' }, beads: [false] });
    expect(rowOf(1, 3, base)).toMatchObject({ kind: 'offPlan', sub: 'off-plan · instead of Shrug', load: { value: '—', unit: 'kg' } });
    const d = withSets({ [exerciseKey(1, 'x2')]: ex({ sets: [set(20, 15), set(25, 12)] }) });
    expect(rowOf(1, 3, d)).toMatchObject({
      sub: 'off-plan · instead of Shrug · 20×15  25×12',
      // The load it is being done at: the last set's.
      load: { value: '25', unit: 'kg' },
      beads: [true, true],
      done: true,
      opens: 3,
    });
  });

  it('Resume goes past a swapped exercise to the off-plan work', () => {
    const d = withSets({ [exerciseKey(1, 0)]: ex({ outcome: 'completed' }) });
    expect(resumeTarget(day(1), d)).toEqual({ exerciseIndex: 2, name: 'Face Pull', set: 1 });
  });

  it('asks How it felt of off-plan work once the day is done', () => {
    const d = withSets({
      [exerciseKey(1, 0)]: ex({ outcome: 'completed' }),
      [exerciseKey(1, 'x1')]: ex({ sets: [set(15, 15)], difficulty: 'easy' }),
      [exerciseKey(1, 'x2')]: ex({ sets: [set(20, 15)] }),
    });
    expect(missingFeel(validPlan, d, 1)).toEqual({
      text: 'How it felt is missing on Cable Crunch. The next plan is built from it.',
      cta: 'Go to Cable Crunch',
      exerciseIndex: 3,
    });
  });
});


describe('ending a day early', () => {
  const three = [set(5, 15), set(5, 15), set(5, 15)];

  it('has sets once a set is in, and not for an outcome alone', () => {
    expect(hasSets(day(1), emptyWeekDraft(3))).toBe(false);
    expect(hasSets(day(1), draft({ [exerciseKey(1, 0)]: ex({ outcome: 'skipped' }) }))).toBe(false);
    expect(hasSets(day(1), draft({ [exerciseKey(1, 1)]: ex({ sets: [set(20, 12)] }) }))).toBe(true);
  });

  it('names what is skipped, and what keeps its sets as couldn\'t finish', () => {
    const d = draft({ [exerciseKey(3, 0)]: ex({ sets: [set(80, 10), set(80, 9)], difficulty: 'hard' }) });
    expect(endDayText(validPlan, d, day(3))).toBe(
      "Plank will be marked skipped. Leg Press keeps its 2 sets as couldn't finish.",
    );
  });

  it('lists several skipped together, and says set for one', () => {
    const d = draft({ [exerciseKey(1, 0)]: ex({ sets: [set(5, 15)], difficulty: 'easy' }) });
    expect(endDayText(validPlan, d, day(1))).toBe("Shrug will be marked skipped. Lateral Raise keeps its 1 set as couldn't finish.");
    expect(endDayText(validPlan, emptyWeekDraft(3), day(1))).toBe('Lateral Raise and Shrug will be marked skipped.');
  });

  it('adds that How it felt is missing, from any exercise with sets', () => {
    const d = draft({ [exerciseKey(1, 0)]: ex({ sets: three }), [exerciseKey(1, 1)]: ex({ sets: [set(20, 12)] }) });
    expect(endDayText(validPlan, d, day(1))).toBe(
      "Shrug keeps its 1 set as couldn't finish. How it felt is missing on Lateral Raise and Shrug. The next plan is built from it.",
    );
  });

  it('says an off-plan exercise nobody started is left out', () => {
    const base = addOffPlan(addOffPlan(emptyWeekDraft(3), 1, { patternId: 'face_pull' }), 1, { patternId: 'cable_crunch' });
    const d = { ...base, exercises: { [exerciseKey(1, 0)]: ex({ sets: three, difficulty: 'easy' }), [exerciseKey(1, 1)]: ex({ sets: three, difficulty: 'easy' }) } };
    expect(endDayText(validPlan, d, day(1))).toBe("Face Pull and Cable Crunch were added but not started, and won't be sent.");
  });
});

describe('weekDone', () => {
  const d = (day: number, plan: ServerDay['plan'], type = 'push'): ServerDay => ({ day, type, label: type, plan });
  const week = [d(1, 'ready'), d(2, 'ready', 'pull'), d(3, 'none', 'rest')];

  it('is true once every training day is planned and completed, rest days aside', () => {
    expect(weekDone(7, week, ['7:1', '7:2'])).toBe(true);
  });

  it('is false while a planned day is not completed, or is completed in another week', () => {
    expect(weekDone(7, week, ['7:1'])).toBe(false);
    expect(weekDone(7, week, ['6:1', '6:2'])).toBe(false);
  });

  it.each(['none', 'planning', 'failed'] as const)('is false while a training day is %s', (plan) => {
    expect(weekDone(7, [...week, d(4, plan, 'legs')], ['7:1', '7:2', '7:4'])).toBe(false);
  });

  it("is false while the server's days can't be read, and for a week with no training day", () => {
    expect(weekDone(7, undefined, ['7:1'])).toBe(false);
    expect(weekDone(7, [d(1, 'none', 'rest')], [])).toBe(false);
  });
});

describe('canReplan', () => {
  const planned: ServerDay = { day: 1, type: 'push', label: 'Push', plan: 'ready' };

  it('is true for a planned day with no set logged', () => {
    expect(canReplan(day(1), emptyWeekDraft(3), planned)).toBe(true);
    expect(canReplan(day(1), draft({ [exerciseKey(1, 0)]: ex({ outcome: 'skipped' }) }), planned)).toBe(true);
  });

  it('is false once a set is in, or when the server has no ready plan for the day', () => {
    expect(canReplan(day(1), draft({ [exerciseKey(1, 1)]: ex({ sets: [set(20, 12)] }) }), planned)).toBe(false);
    expect(canReplan(day(1), emptyWeekDraft(3), { ...planned, plan: 'planning' })).toBe(false);
    expect(canReplan(day(1), emptyWeekDraft(3), undefined)).toBe(false);
    expect(canReplan(undefined, emptyWeekDraft(3), planned)).toBe(false);
  });
});
