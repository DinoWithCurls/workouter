import type { JobStatus } from '@/api/schema';
import type { PlanDay, PlanExercise } from '@/schema';

import {
  dayNames,
  entriesFrom,
  jobLabel,
  jobStart,
  lineShown,
  jobOutcomeOf,
  parseEntries,
  planningLine,
  reviewRow,
  reviewSub,
  sessionMinutes,
  timeline,
  type PlanningEntry,
} from '../planning';

const at = (s: number) => new Date(Date.parse('2026-10-13T10:00:00Z') + s * 1000).toISOString();

function status(
  state: 'queued' | 'running' | 'done' | 'failed',
  o: { accepted?: boolean; dayReason?: string; jobReason?: string; steps?: [number, string][]; day?: number } = {},
): JobStatus {
  const day = o.day ?? 3;
  return {
    job: {
      id: 'j1',
      kind: 'plan',
      week: 7,
      days: [day],
      backtest: false,
      status: state,
      spent: 0,
      createdAt: at(0),
      updatedAt: at(60),
      ...(o.jobReason ? { reason: { code: 'x', text: o.jobReason } } : {}),
    },
    days: [{ day, accepted: o.accepted ?? state === 'done', tokens: 0, ...(o.dayReason ? { reason: { code: 'x', text: o.dayReason } } : {}) }],
    steps: (o.steps ?? []).map(([s, text], i) => ({ day, n: i + 1, at: at(s), text })),
  };
}

describe('jobOutcomeOf', () => {
  it('is running until the job has ended, and before it has been read', () => {
    expect(jobOutcomeOf(undefined, 3).kind).toBe('running');
    expect(jobOutcomeOf(status('queued'), 3).kind).toBe('running');
    expect(jobOutcomeOf(status('running'), 3).kind).toBe('running');
  });

  it('is ready when the job is done and accepted the day', () => {
    expect(jobOutcomeOf(status('done'), 3).kind).toBe('ready');
  });

  it("is stopped, with the day's own reason first, when the day was not accepted", () => {
    expect(jobOutcomeOf(status('done', { accepted: false, dayReason: 'checks failed', jobReason: 'job reason' }), 3)).toMatchObject({
      kind: 'stopped',
      text: 'checks failed',
    });
    expect(jobOutcomeOf(status('failed', { jobReason: 'budget used' }), 3)).toMatchObject({ kind: 'stopped', text: 'budget used' });
    expect(jobOutcomeOf(status('failed'), 3)).toMatchObject({ kind: 'stopped', text: 'Planning stopped.' });
  });

  it("reads only the day's own steps, in order", () => {
    const s = status('running', { steps: [[1, 'one'], [2, 'two']] });
    s.steps.push({ day: 4, n: 1, at: at(3), text: 'another day' });
    s.steps.reverse();
    expect(jobOutcomeOf(s, 3).steps.map((x) => x.text)).toEqual(['one', 'two']);
  });

  it('is stopped for a job the server no longer has', () => {
    expect(jobOutcomeOf(undefined, 3, true)).toMatchObject({ kind: 'stopped', text: expect.stringContaining('no longer has this job') });
  });
});

describe('the planning line', () => {
  const names = dayNames(7, 3, 7, 'Legs');

  it('names a day of the week on show by its number, and a later week by its week too', () => {
    expect(names).toEqual({ short: 'Day 3', title: 'Day 3 · Legs' });
    expect(dayNames(8, 1, 7, 'Push')).toEqual({ short: 'Week 8 · Day 1', title: 'Week 8 · Day 1 · Push' });
    expect(dayNames(8, 1, 7)).toEqual({ short: 'Week 8 · Day 1', title: 'Week 8 · Day 1' });
  });

  it('says the step and shows the latest while it runs', () => {
    const started = planningLine(jobOutcomeOf(status('running'), 3), names);
    expect(started).toMatchObject({ head: 'Day 3 planning', text: 'Getting started…', live: true, opens: 'Planning' });
    const second = jobOutcomeOf(status('running', { steps: [[1, 'Planning Day 3 · Legs'], [9, 'Looked up 6 weeks of Leg Press']] }), 3);
    expect(planningLine(second, names)).toMatchObject({ head: 'Day 3 planning · step 2', text: 'Looked up 6 weeks of Leg Press' });
  });

  it('says it is ready to look over, and opens the plan', () => {
    expect(planningLine(jobOutcomeOf(status('done'), 3), names)).toMatchObject({
      head: 'Day 3 · Legs is ready to look over',
      live: false,
      stopped: false,
      opens: 'Review',
    });
  });

  it('says it stopped, with the reason, and opens the steps', () => {
    expect(planningLine(jobOutcomeOf(status('failed', { jobReason: 'budget used' }), 3), names)).toMatchObject({
      head: 'Day 3 planning stopped',
      text: 'budget used',
      stopped: true,
      opens: 'Planning',
    });
  });

  describe('is drawn', () => {
    const entry: PlanningEntry = { key: 'k', job: 'j1', startedAt: 0, looked: false };
    const server = (plan: 'none' | 'ready') => ({ day: 3, type: 'legs', label: 'Legs', plan });

    it('while it runs, and until a ready result is looked over', () => {
      expect(lineShown(entry, jobOutcomeOf(status('running'), 3), server('none'))).toBe(true);
      expect(lineShown(entry, jobOutcomeOf(status('done'), 3), server('ready'))).toBe(true);
      expect(lineShown({ ...entry, looked: true }, jobOutcomeOf(status('done'), 3), server('ready'))).toBe(false);
    });

    it('for a stop, unless the server has since planned the day', () => {
      const stopped = jobOutcomeOf(status('failed'), 3);
      expect(lineShown(entry, stopped, server('none'))).toBe(true);
      expect(lineShown(entry, stopped, undefined)).toBe(true);
      expect(lineShown(entry, stopped, server('ready'))).toBe(false);
    });
  });
});

describe('the timeline', () => {
  it('times each step from the job start, with the last one live while it runs', () => {
    const o = jobOutcomeOf(status('running', { steps: [[5, 'Planning Day 3 · Legs'], [42, 'Looked up 6 weeks of Leg Press']] }), 3);
    expect(timeline(o, jobStart(status('running')))).toEqual([
      { n: 1, time: '0:05', text: 'Planning Day 3 · Legs', kind: 'done' },
      { n: 2, time: '0:42', text: 'Looked up 6 weeks of Leg Press', kind: 'live' },
    ]);
  });

  it('ends on a final step when accepted, and a failure when stopped', () => {
    const steps: [number, string][] = [[5, 'a'], [125, 'b']];
    expect(timeline(jobOutcomeOf(status('done', { steps }), 3), 0).map((i) => i.kind)).toEqual(['done', 'final']);
    const stopped = timeline(jobOutcomeOf(status('failed', { steps }), 3), Date.parse(at(0)));
    expect(stopped.map((i) => i.kind)).toEqual(['done', 'failure']);
    expect(stopped[1].time).toBe('2:05');
  });

  it('gives a job that stopped before its first step the reason as its step', () => {
    expect(timeline(jobOutcomeOf(status('failed', { jobReason: 'budget used' }), 3), null)).toEqual([
      { n: 1, time: '', text: 'budget used', kind: 'failure' },
    ]);
    expect(timeline(jobOutcomeOf(status('running'), 3), null)).toEqual([]);
  });

  it('has no times when the job start is not known', () => {
    expect(timeline(jobOutcomeOf(status('running', { steps: [[5, 'a']] }), 3), null)[0].time).toBe('');
    expect(jobStart(undefined)).toBeNull();
  });
});

describe('what the phone keeps', () => {
  it('reads back only well-formed days', () => {
    expect(
      parseEntries({
        '6:1': { key: 'k', job: 'j1', startedAt: 5, looked: true },
        '6:2': { key: 'k2', startedAt: 6 },
        'six:1': { key: 'k', startedAt: 1, looked: false },
        '6:3': { startedAt: 1 },
        '6:4': 'nope',
        '7:1': { key: 'k3', startedAt: 7, phase: 'ease' },
        '7:2': { key: 'k4', startedAt: 8, phase: 'build' },
        '7:3': { key: 'k5', startedAt: 9, phase: 'heavy' },
      }),
    ).toEqual({
      '6:1': { key: 'k', job: 'j1', startedAt: 5, looked: true },
      '6:2': { key: 'k2', startedAt: 6, looked: false },
      '7:1': { key: 'k3', startedAt: 7, looked: false, phase: 'ease' },
      '7:2': { key: 'k4', startedAt: 8, looked: false, phase: 'build' },
      '7:3': { key: 'k5', startedAt: 9, looked: false },
    });
    expect(parseEntries(null)).toEqual({});
    expect(parseEntries('x')).toEqual({});
  });

  it('lists the days from a week on, earliest first', () => {
    const e = (k: string) => [k, { key: k, startedAt: 0, looked: false }];
    const entries = Object.fromEntries([e('7:3'), e('6:1'), e('8:1'), e('7:1')]);
    expect(entriesFrom(entries, 7)).toEqual([
      { week: 7, day: 1 },
      { week: 7, day: 3 },
      { week: 8, day: 1 },
    ]);
  });
});

describe('the review', () => {
  const ex = (patch: Partial<PlanExercise>): PlanExercise => ({
    patternId: 'leg_press',
    targetSets: 3,
    targetReps: '10-12',
    targetWeightKg: 80,
    restSeconds: 120,
    notes: '',
    ...patch,
  });
  const day = (...exercises: PlanExercise[]): PlanDay => ({ dayNumber: 3, label: 'Legs', exercises });

  it('writes a row as the design does', () => {
    expect(reviewRow(ex({ notes: 'Slow on the way down.' }))).toEqual({
      patternId: 'leg_press',
      name: 'Leg Press',
      sub: '3 × 10–12 · rest 120 s',
      note: 'Slow on the way down.',
      load: { value: '80', unit: 'kg' },
    });
    expect(reviewRow(ex({ restSeconds: 0 })).sub).toBe('3 × 10–12');
  });

  it('has no load for a timed hold', () => {
    expect(reviewRow(ex({ patternId: 'plank', targetReps: '45s', targetWeightKg: null, restSeconds: 60 })).load).toBeNull();
  });

  it("estimates the session from each set's work and rest, to 5 minutes", () => {
    // 3 × (40 + 120) s = 8 min -> 10; six of them = 48 min -> 50.
    expect(sessionMinutes(day(ex({})))).toBe(10);
    expect(sessionMinutes(day(...Array.from({ length: 6 }, () => ex({}))))).toBe(50);
    expect(reviewSub(day(...Array.from({ length: 6 }, () => ex({}))))).toBe('6 exercises · about 50 minutes');
    expect(reviewSub(day(ex({})))).toBe('1 exercise · about 10 minutes');
  });

  it('counts a timed hold at its length and cardio at its minutes', () => {
    // 3 × (45 + 60) s = 5.25 min -> 5.
    expect(sessionMinutes(day(ex({ patternId: 'plank', targetReps: '45s', targetWeightKg: null, restSeconds: 60 })))).toBe(5);
    // 1 × 20 min.
    expect(sessionMinutes(day(ex({ patternId: 'treadmill_incline_walk', targetSets: 1, targetReps: '20 min', targetWeightKg: null, restSeconds: 0 })))).toBe(20);
  });
});

describe('the label a job wrote', () => {
  it('is read from the accepted day', () => {
    const s = status('done');
    s.days[0].plan = { dayNumber: 3, label: 'Legs', exercises: [] };
    expect(jobLabel(s, 3)).toBe('Legs');
    expect(jobLabel(status('running'), 3)).toBeUndefined();
    expect(jobLabel(undefined, 3)).toBeUndefined();
  });
});
