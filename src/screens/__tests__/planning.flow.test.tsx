import AsyncStorage from '@react-native-async-storage/async-storage';

import { ApiError, type Client } from '@/api/client';
import type { DayPlan, JobStatus } from '@/api/schema';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { appNavigation, emptyServer, renderApp, teardownApp } from '@/test-app';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

/**
 * Planning, end to end: the real app with week 6 on the server and the network
 * faked. The planner is the test: it says what a job's status is at each poll.
 */

jest.setTimeout(20_000);
afterEach(teardownApp);

type Day = { day: number; type: string; label: string; plan: 'none' | 'planning' | 'ready' | 'failed' };

const PUSH: Day = { day: 1, type: 'push', label: 'Push', plan: 'none' };
const PULL: Day = { day: 2, type: 'pull', label: 'Pull', plan: 'ready' };
const LEGS: Day = { day: 3, type: 'legs', label: 'Legs', plan: 'none' };
const REST: Day = { day: 4, type: 'rest', label: 'Rest', plan: 'none' };

const planOf = (day: Day): DayPlan => ({
  day: day.day,
  label: day.label,
  source: 'generated',
  exercises: [
    { slotId: 's1', patternId: 'lat_pulldown', targetSets: 3, targetReps: '10-12', targetWeightKg: 30, restSeconds: 90, notes: 'Keep the elbows in.' },
    { slotId: 's2', patternId: 'face_pull', targetSets: 3, targetReps: '12-15', targetWeightKg: 15, restSeconds: 60 },
    { slotId: 's3', patternId: 'hammer_curl', targetSets: 3, targetReps: '10-12', targetWeightKg: 10, restSeconds: 60 },
  ],
});

const T0 = Date.parse('2026-10-13T10:00:00Z');
const at = (seconds: number) => new Date(T0 + seconds * 1000).toISOString();
const REASON = "Today's planning budget is used up. Planning works again after it resets.";

/** A job as `GET /jobs/{id}` reports it. Steps are [seconds in, text]. */
function status(id: string, week: number, day: number, state: 'running' | 'done' | 'failed', steps: [number, string][] = []): JobStatus {
  const reason = state === 'failed' ? { code: 'daily_budget', text: REASON } : undefined;
  return {
    job: { id, kind: 'plan', week, days: [day], backtest: false, status: state, spent: 0, createdAt: at(0), updatedAt: at(60), reason },
    days: [{ day, accepted: state === 'done', tokens: 0, reason }],
    steps: steps.map(([s, text], i) => ({ day, n: i + 1, at: at(s), text })),
  };
}

/** The server: week 6 with these days, and week 7 once `world.week7` is set. */
function makeWorld(days: Day[]) {
  const world = {
    days: days.map((d) => ({ ...d })),
    week7: false,
    /** What each job reads as; a test changes it between polls. */
    jobs: {} as Record<string, JobStatus | Error>,
    planDays: jest.fn(),
    putDayLog: jest.fn(async () => ({ etag: '"1"', stored: { stored: true, week: 6, day: 2, changed: true } })),
    count: 0,
    client: null as unknown as Client,
  };
  world.planDays.mockImplementation(async (week: number, ds: number[]) => {
    const id = `j${++world.count}`;
    world.jobs[id] ??= status(id, week, ds[0], 'running');
    const day = week === 6 ? world.days.find((d) => d.day === ds[0]) : undefined;
    if (day && day.plan !== 'ready') day.plan = 'planning';
    return { id, kind: 'plan', week, days: ds, backtest: false, status: 'queued', spent: 0, createdAt: at(0), updatedAt: at(0) };
  });
  world.client = {
    weeks: async () => ({
      weeks: [
        { week: 6, plan: 'generated', planDays: world.days.filter((d) => d.plan === 'ready').length, phase: 'build', trainedDays: 0, sets: 0 },
        ...(world.week7 ? [{ week: 7, plan: 'generated', planDays: 1, phase: 'build', trainedDays: 0, sets: 0 }] : []),
      ],
    }),
    week: async (week: number) =>
      week === 7
        ? { week: 7, phase: 'build', days: [{ ...PUSH, plan: 'ready', log: 'none', offPlanAllowed: true }] }
        : { week: 6, phase: 'build', days: world.days.map((d) => ({ ...d, log: 'none', offPlanAllowed: true })) },
    dayPlan: async (week: number, day: number) => {
      const d = week === 7 ? PUSH : world.days.find((x) => x.day === day);
      return d && (week === 7 || d.plan === 'ready') ? planOf(d) : null;
    },
    dayLog: async () => null,
    putDayLog: world.putDayLog,
    planDays: world.planDays,
    job: async (id: string) => {
      const j = world.jobs[id];
      if (j instanceof Error) throw j;
      const stopped = j.job.status === 'failed' ? world.days.find((d) => d.day === j.job.days[0]) : undefined;
      if (stopped) stopped.plan = 'failed';
      return j;
    },
  } as unknown as Client;
  return world;
}

const lat = (n: number) => ({ sets: Array.from({ length: n }, () => ({ weightKg: 30, reps: 12 })), notes: '' });

async function open(
  world: ReturnType<typeof makeWorld>,
  stored: { completed?: string[]; unsent?: Record<string, number>; sets?: number; planning?: unknown } = {},
) {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    ['workouter:completed', JSON.stringify(stored.completed ?? [])],
    ['workouter:unsent', JSON.stringify(stored.unsent ?? {})],
    ['workouter:draft:6', JSON.stringify({ week: 6, generalNotes: '', exercises: stored.sets ? { '2:0': lat(stored.sets) } : {} })],
    ...(stored.planning ? ([['workouter:planning', JSON.stringify(stored.planning)]] as [string, string][]) : []),
  ]);
  await renderApp(world.client);
  await screen.findByRole('header', { name: 'Week 6' });
  await screen.findByRole('button', { name: /^Lat Pulldown/ });
}

const tab = (n: number) => screen.getByRole('tab', { name: new RegExp(`^Day ${n},`) });
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const route = () => appNavigation.getCurrentRoute();
const menu = () => press('More');
const inMenu = (name: string) => screen.queryByRole('button', { name });
const stored = async () => JSON.parse((await AsyncStorage.getItem('workouter:planning')) ?? '{}');
const BANNER = 'Tap to see the plan';

async function planDayOne(world: ReturnType<typeof makeWorld>) {
  await fireEvent.press(tab(1));
  await press('Plan this day');
  await waitFor(() => expect(route()?.name).toBe('Planning'));
  return world;
}

describe('Plan this day', () => {
  it('sends the days still waiting first, without waiting for them, and opens the steps', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'running', [[3, 'Planning Day 1 · Push']]);
    await open(world, { completed: ['6:2'], unsent: { '6:2': 1 }, sets: 3 });

    await fireEvent.press(tab(1));
    expect(screen.getByText("Day 1 · Push isn't planned yet.")).toBeOnTheScreen();
    await press('Plan this day');

    await waitFor(() => expect(world.planDays).toHaveBeenCalledWith(6, [1], expect.any(String), undefined));
    // The finished day goes first; without that it would wait out its pause.
    expect(world.putDayLog).toHaveBeenCalledTimes(1);
    expect(world.putDayLog.mock.invocationCallOrder[0]).toBeLessThan(world.planDays.mock.invocationCallOrder[0]);
    await waitFor(() => expect(route()).toMatchObject({ name: 'Planning', params: { week: 6, day: 1 } }));
  });

  it('starts one job however often it is pressed', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);

    await fireEvent.press(tab(1));
    const button = screen.getByRole('button', { name: 'Plan this day' });
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });

    await waitFor(() => expect(route()?.name).toBe('Planning'));
    expect(world.planDays).toHaveBeenCalledTimes(1);
    expect(Object.keys(await stored())).toEqual(['6:1']);
  });

  it.each([
    ['day_has_logs', 409, 'Day 1 has sets logged. Add exercises off-plan instead.'],
    ['rate_limited', 429, 'Planning is being asked too often. Try again in a minute.'],
  ])('shows the refusal (%s) in its own words and starts nothing', async (code, httpStatus, text) => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.planDays.mockRejectedValue(new ApiError(httpStatus, code, text, code === 'rate_limited' ? 60 : undefined));
    await open(world);

    await fireEvent.press(tab(1));
    await press('Plan this day');

    expect(await screen.findByText(text)).toBeOnTheScreen();
    await press('OK');
    expect(screen.queryByText(text)).toBeNull();
    // A refusal is shown, not waited out, and leaves the day as it was.
    expect(world.planDays).toHaveBeenCalledTimes(1);
    expect(route()?.name).toBe('Week');
    expect(screen.getByRole('button', { name: 'Plan this day' })).toBeOnTheScreen();
    expect(screen.queryByText(/planning ·/)).toBeNull();
    await waitFor(async () => expect(await stored()).toEqual({}));
  });
});

describe('the steps', () => {
  it('appear on Planning as each poll returns them, and the line on Week follows', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'running', [[2, 'Planning Day 1 · Push']]);
    await open(world);
    await planDayOne(world);

    expect(await screen.findByRole('header', { name: 'Planning Day 1 · Push' })).toBeOnTheScreen();
    expect(await screen.findByText('Step 1. Usually a few minutes.')).toBeOnTheScreen();
    // The title, and the first step, which the server words the same.
    expect(screen.getAllByText('Planning Day 1 · Push')).toHaveLength(2);
    expect(screen.getByText("You can leave. Week shows when it's ready.")).toBeOnTheScreen();

    world.jobs.j1 = status('j1', 6, 1, 'running', [
      [2, 'Planning Day 1 · Push'],
      [42, 'Looked up 6 weeks of Lat Pulldown'],
    ]);
    expect(await screen.findByText('Looked up 6 weeks of Lat Pulldown', {}, { timeout: 5000 })).toBeOnTheScreen();
    expect(screen.getByText('Step 2. Usually a few minutes.')).toBeOnTheScreen();
    expect(screen.getByText('0:02')).toBeOnTheScreen();
    expect(screen.getByText('0:42')).toBeOnTheScreen();

    await press('Leave it running');
    expect(route()?.name).toBe('Week');
    const line = screen.getByRole('button', { name: /^Day 1 planning · step 2/ });
    expect(line).toHaveAccessibleName('Day 1 planning · step 2. Looked up 6 weeks of Lat Pulldown');
    expect(tab(1)).toHaveAccessibleName('Day 1, Push, planning');

    await fireEvent.press(line);
    expect(route()).toMatchObject({ name: 'Planning', params: { week: 6, day: 1 } });
  });

  it('stopped: the reason, then Try again starts a new job under a new key', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'failed', [
      [2, 'Planning Day 1 · Push'],
      [30, `Stopped: ${REASON}`],
    ]);
    await open(world);
    await planDayOne(world);

    expect(await screen.findByText('Planning stopped.')).toBeOnTheScreen();
    // Said once, by the timeline's last step, not again above Try again.
    expect(screen.getAllByText(REASON, { exact: false })).toHaveLength(1);

    // The line on Week says it, and opens the steps again.
    await press(/^Back to Week/);
    const line = screen.getByRole('button', { name: `Day 1 planning stopped. ${REASON}` });
    await fireEvent.press(line);
    expect(route()?.name).toBe('Planning');

    await press('Try again');
    await waitFor(() => expect(world.planDays).toHaveBeenCalledTimes(2));
    const [first, second] = world.planDays.mock.calls.map((c) => c[2]);
    expect(first).toEqual(expect.any(String));
    expect(second).not.toBe(first);
    expect(await screen.findByText('Leave it running')).toBeOnTheScreen();
    expect(screen.queryByText('Try again')).toBeNull();
  });

  it('a job the server no longer knows shows as stopped', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j9 = new ApiError(404, 'not_found', 'no such job');
    await open(world, { planning: { '6:1': { key: 'k', job: 'j9', startedAt: Date.now(), looked: false } } });

    expect(await screen.findByText('Day 1 planning stopped')).toBeOnTheScreen();
    expect(screen.getByText(/server no longer has this job/)).toBeOnTheScreen();
  });
});

describe('a day that is ready', () => {
  const finish = (world: ReturnType<typeof makeWorld>) => {
    world.days[0] = { ...PUSH, plan: 'ready' };
    world.jobs.j1 = status('j1', 6, 1, 'done', [
      [2, 'Planning Day 1 · Push'],
      [50, 'Day 1 accepted: 3 exercises'],
    ]);
  };

  it('shows a line and a banner, Review shows the plan, and Got it clears the line', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'running', [[2, 'Planning Day 1 · Push']]);
    await open(world);
    await planDayOne(world);
    await press('Leave it running');
    expect(screen.queryByText(BANNER)).toBeNull();

    finish(world);
    expect(await screen.findByText(BANNER, {}, { timeout: 5000 })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^Day 1 · Push is ready to look over/ })).toHaveLength(2);
    expect(tab(1)).toHaveAccessibleName('Day 1, Push, planned');

    await fireEvent.press(screen.getByText(BANNER));
    expect(route()).toMatchObject({ name: 'Review', params: { week: 6, day: 1 } });
    expect(screen.queryByText(BANNER)).toBeNull();
    expect(await screen.findByRole('header', { name: 'Day 1 · Push' })).toBeOnTheScreen();
    expect(screen.getByText('3 exercises · about 15 minutes')).toBeOnTheScreen();
    expect(screen.getByText('Lat Pulldown')).toBeOnTheScreen();
    expect(screen.getByText('3 × 10–12 · rest 90 s')).toBeOnTheScreen();
    expect(screen.getByText('Keep the elbows in.')).toBeOnTheScreen();
    expect(screen.getByText('3 × 12–15 · rest 60 s')).toBeOnTheScreen();

    await press('Got it');
    expect(route()?.name).toBe('Week');
    expect(screen.queryByRole('button', { name: /is ready to look over/ })).toBeNull();
    expect((await stored())['6:1']).toMatchObject({ job: 'j1', looked: true });
  });

  it('is not announced while its steps are open; Look over goes to Review', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'running', [[2, 'Planning Day 1 · Push']]);
    await open(world);
    await planDayOne(world);
    expect(await screen.findByText('Step 1. Usually a few minutes.')).toBeOnTheScreen();

    finish(world);
    expect(await screen.findByText('Planned. Look it over before you train.', {}, { timeout: 5000 })).toBeOnTheScreen();
    expect(screen.getByText('Day 1 accepted: 3 exercises')).toBeOnTheScreen();
    expect(screen.queryByText(BANNER)).toBeNull();

    await press('Look over Day 1');
    expect(route()).toMatchObject({ name: 'Review', params: { week: 6, day: 1 } });
    expect(screen.queryByText(BANNER)).toBeNull();
  });
});

describe('Plan again and Re-plan', () => {
  it('Re-plan is in the menu until the first set is logged, then it is not', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);
    await menu();
    expect(inMenu('Re-plan Day 2')).toBeOnTheScreen();
    await press('Close');

    await teardownAndReopen(world, { sets: 1 });
    await menu();
    expect(inMenu('Add an off-plan exercise')).toBeOnTheScreen();
    expect(inMenu('Re-plan Day 2')).toBeNull();
  });

  it('Re-plan asks first, then plans the day again and opens its steps', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);
    await menu();
    await press('Re-plan Day 2');
    expect(screen.getByText('Plan Day 2 again from scratch?')).toBeOnTheScreen();
    expect(screen.getByText("The coach replaces today's plan.")).toBeOnTheScreen();

    await press('Keep it');
    expect(world.planDays).not.toHaveBeenCalled();

    await menu();
    await press('Re-plan Day 2');
    await press('Plan again');
    await waitFor(() => expect(world.planDays).toHaveBeenCalledWith(6, [2], expect.any(String), undefined));
    await waitFor(() => expect(route()).toMatchObject({ name: 'Planning', params: { week: 6, day: 2 } }));
  });

  it('Plan again on Review asks first and is gone once a set is logged', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);
    await act(async () => appNavigation.navigate('Review', { week: 6, day: 2 }));

    expect(await screen.findByRole('header', { name: 'Day 2 · Pull' })).toBeOnTheScreen();
    await press('Plan again');
    expect(screen.getByText('Plan Day 2 again from scratch?')).toBeOnTheScreen();
    expect(screen.getByText('The coach replaces this plan.')).toBeOnTheScreen();
    await press('Keep it');
    expect(world.planDays).not.toHaveBeenCalled();
    await press('Plan again');
    // The footer's button and the dialog's share a name now; the dialog is drawn last.
    await fireEvent.press(screen.getAllByRole('button', { name: 'Plan again' }).at(-1)!);
    await waitFor(() => expect(world.planDays).toHaveBeenCalledWith(6, [2], expect.any(String), undefined));
    await waitFor(() => expect(route()?.name).toBe('Planning'));
  });

  it('Review has no Plan again after a set is logged, only Got it', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world, { sets: 1 });
    await act(async () => appNavigation.navigate('Review', { week: 6, day: 2 }));

    expect(await screen.findByRole('header', { name: 'Day 2 · Pull' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Plan again' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Got it' })).toBeOnTheScreen();
  });
});

/** Opens week 6 afresh with other things on the phone. */
async function teardownAndReopen(world: ReturnType<typeof makeWorld>, stored: Parameters<typeof open>[1]) {
  await screen.unmount();
  teardownApp();
  await open(world, stored);
}

describe('Start Week', () => {
  const done = (...extra: Day[]) => makeWorld([{ ...PUSH, plan: 'ready' }, PULL, ...extra]);
  const text = "Week 6 is done. Start Week 7 when you're ready.";

  it('is offered once every training day is planned and completed, and not before', async () => {
    const world = done(REST);
    await open(world, { completed: ['6:1', '6:2'] });
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start Week 7' })).toBeOnTheScreen();
  });

  it.each([
    ['a planned day is not completed', () => done(REST), ['6:2']],
    ['a day is not planned', () => done(LEGS, REST), ['6:1', '6:2', '6:3']],
    ['a day is being planned', () => done({ ...LEGS, plan: 'planning' }, REST), ['6:1', '6:2', '6:3']],
    ['a day stopped', () => done({ ...LEGS, plan: 'failed' }, REST), ['6:1', '6:2', '6:3']],
  ])('is not offered while %s', async (_, build, completed) => {
    await open(build(), { completed });
    expect(screen.queryByText(text)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Start Week 7' })).toBeNull();
  });

  it('asks first, then plans Day 1 of the next week, and the phone moves when it is ready', async () => {
    const world = done(REST);
    await open(world, { completed: ['6:1', '6:2'] });

    await press('Start Week 7');
    expect(screen.getByText('Start Week 7?')).toBeOnTheScreen();
    expect(screen.getByText('Its Day 1 is planned now. Days of Week 6 not trained stay in History as not logged.')).toBeOnTheScreen();
    await press('Not now');
    expect(world.planDays).not.toHaveBeenCalled();
    expect(screen.getByText(text)).toBeOnTheScreen();

    await press('Start Week 7');
    await press(/^Normal week/);
    await waitFor(() => expect(world.planDays).toHaveBeenCalledWith(7, [1], expect.any(String), 'build'));
    await waitFor(() => expect(route()).toMatchObject({ name: 'Planning', params: { week: 7, day: 1 } }));
    expect(await screen.findByRole('header', { name: 'Planning Week 7 · Day 1' })).toBeOnTheScreen();

    await press('Leave it running');
    expect(screen.getByRole('button', { name: /^Week 7 · Day 1 planning/ })).toBeOnTheScreen();
    expect(screen.queryByText(text)).toBeNull();

    // Day 1 of week 7 is planned: the phone moves to the new week by itself.
    world.week7 = true;
    world.jobs.j1 = status('j1', 7, 1, 'done', [[2, 'Planning Day 1 · Push'], [50, 'Day 1 accepted: 3 exercises']]);
    expect(await screen.findByRole('header', { name: 'Week 7' }, { timeout: 8000 })).toBeOnTheScreen();
    // The line, and the banner over it.
    expect(await screen.findAllByRole('button', { name: /^Day 1 · Push is ready to look over/ })).toHaveLength(2);
  });

  it('is also in the ⋯ menu at any time, and asks first', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);
    expect(screen.queryByText(text)).toBeNull();

    await menu();
    await press('Start Week 7 now');
    expect(screen.getByText('Start Week 7?')).toBeOnTheScreen();
    await press(/^Lighter week/);
    await waitFor(() => expect(world.planDays).toHaveBeenCalledWith(7, [1], expect.any(String), 'ease'));
    await waitFor(() => expect(route()).toMatchObject({ name: 'Planning', params: { week: 7, day: 1 } }));
  });

  it('offers a normal or a lighter week, and Not now plans nothing', async () => {
    const world = done(REST);
    await open(world, { completed: ['6:1', '6:2'] });
    await press('Start Week 7');
    expect(screen.getByText('Loads go up where you\'ve earned it.')).toBeOnTheScreen();
    expect(screen.getByText('For pain or real soreness, not a missed day. Lighter loads, 12-15 reps.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'START WEEK 7' })).toBeNull();
    await press('Not now');
    expect(world.planDays).not.toHaveBeenCalled();
    expect(screen.queryByText('Start Week 7?')).toBeNull();
  });

  it('remembers the kind of week with the request', async () => {
    const world = done(REST);
    await open(world, { completed: ['6:1', '6:2'] });
    await press('Start Week 7');
    await press(/^Lighter week/);
    await waitFor(async () => expect((await stored())['7:1']).toMatchObject({ phase: 'ease' }));
  });
});

describe('across a restart', () => {
  it('remembers the job, polls it again, and announces it when it ends', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'running', [[2, 'Planning Day 1 · Push']]);
    await open(world);
    await planDayOne(world);
    await waitFor(async () => expect((await stored())['6:1']).toMatchObject({ job: 'j1', looked: false }));
    const key = world.planDays.mock.calls[0][2];
    expect((await stored())['6:1'].key).toBe(key);

    // The app is closed and opened again; the planner is still at it.
    await screen.unmount();
    teardownApp();
    const after = makeWorld([PUSH, PULL, LEGS, REST]);
    after.jobs.j1 = status('j1', 6, 1, 'running', [[2, 'Planning Day 1 · Push'], [20, 'Looked up 6 weeks of Lat Pulldown']]);
    await renderApp(after.client);
    expect(await screen.findByRole('button', { name: /^Day 1 planning · step 2/ })).toBeOnTheScreen();
    expect(after.planDays).not.toHaveBeenCalled();

    after.days[0] = { ...PUSH, plan: 'ready' };
    after.jobs.j1 = status('j1', 6, 1, 'done', [[2, 'Planning Day 1 · Push'], [50, 'Day 1 accepted: 3 exercises']]);
    expect(await screen.findByText(BANNER, {}, { timeout: 5000 })).toBeOnTheScreen();
  });

  it('asks again with the same key for a request the app was closed in the middle of', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'running');
    await open(world, { planning: { '6:1': { key: 'key-from-before', startedAt: Date.now(), looked: false } } });

    await waitFor(() => expect(world.planDays).toHaveBeenCalledWith(6, [1], 'key-from-before', undefined));
    expect(await screen.findByRole('button', { name: /^Day 1 planning/ })).toBeOnTheScreen();
    await waitFor(async () => expect((await stored())['6:1']).toMatchObject({ key: 'key-from-before', job: 'j1' }));
  });
});

describe('a lighter week cut short', () => {
  it('is asked again with the same key and the same kind of week', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world, { planning: { '7:1': { key: 'key-from-before', startedAt: Date.now(), looked: false, phase: 'ease' } } });
    await waitFor(() => expect(world.planDays).toHaveBeenCalledWith(7, [1], 'key-from-before', 'ease'));
  });
});

describe("on a week the server doesn't list", () => {
  it('shows no planning at all', async () => {
    await AsyncStorage.clear();
    await AsyncStorage.multiSet([
      ['workouter:plan:3', JSON.stringify(validPlanJson)],
      ['workouter:weeks', JSON.stringify([3])],
      ['workouter:currentWeek', '3'],
      ['workouter:draft:3', JSON.stringify({ week: 3, generalNotes: '', exercises: {} })],
      ['workouter:planning', JSON.stringify({ '3:1': { key: 'k', job: 'j1', startedAt: Date.now(), looked: false } })],
    ]);
    await renderApp({ ...emptyServer, job: async () => status('j1', 3, 1, 'running') } as unknown as Client);
    await screen.findByRole('header', { name: 'Week 3' });

    expect(screen.queryByRole('button', { name: /planning/ })).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: /^Day 6,/ }));
    expect(screen.getByText('Rest day. Nothing to plan or log.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Plan this day' })).toBeNull();
    // A rest day has nothing to offer, so there is no menu.
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: /^Day 1,/ }));
    await menu();
    expect(inMenu('Add an off-plan exercise')).toBeOnTheScreen();
    expect(inMenu('Start Week 4 now')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Re-plan/ })).toBeNull();
  });
});

/* ----------------------------------------------------------- the ⋯ menu */

/** A job the planner has on a day: the phone remembers it and polls it. */
const jobOn = (week: number, day: number) => ({ [`${week}:${day}`]: { key: `k${week}${day}`, job: 'j1', startedAt: Date.now(), looked: false } });
const menuIsClosed = () => expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();

describe('while the planner is on a day', () => {
  it('offers no Re-plan for it, and the rest of the menu stays', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 2, 'running', [[2, 'Planning Day 2 · Pull']]);
    await open(world, { planning: jobOn(6, 2) });
    expect(await screen.findByRole('button', { name: /^Day 2 planning/ })).toBeOnTheScreen();

    await menu();
    expect(inMenu('Re-plan Day 2')).toBeNull();
    expect(inMenu('Add an off-plan exercise')).toBeOnTheScreen();
    expect(inMenu('Start Week 7 now')).toBeOnTheScreen();
  });

  it('offers Re-plan again once the job has ended', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 2, 'done', [[2, 'Planning Day 2 · Pull'], [50, 'Day 2 accepted: 3 exercises']]);
    await open(world, { planning: jobOn(6, 2) });
    expect((await screen.findAllByRole('button', { name: /^Day 2 · Pull is ready to look over/ })).length).toBeGreaterThan(0);

    await menu();
    expect(inMenu('Re-plan Day 2')).toBeOnTheScreen();
  });

  it('offers Re-plan on a day the planner has never been asked about', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);

    await menu();
    expect(inMenu('Re-plan Day 2')).toBeOnTheScreen();
  });

  it("shows an unplanned day's card as See the steps, not Plan this day", async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'running', [[2, 'Planning Day 1 · Push']]);
    await open(world, { planning: jobOn(6, 1) });
    expect(await screen.findByRole('button', { name: /^Day 1 planning/ })).toBeOnTheScreen();

    await fireEvent.press(tab(1));
    expect(screen.getByText("Day 1 · Push isn't planned yet.")).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Plan this day' })).toBeNull();
    await press('See the steps');
    expect(route()).toMatchObject({ name: 'Planning', params: { week: 6, day: 1 } });
  });

  it("shows an unplanned day's card as Plan this day once the job has ended, with no steps to see", async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'done', [[2, 'Planning Day 1 · Push']]);
    await open(world, { planning: jobOn(6, 1) });
    expect((await screen.findAllByRole('button', { name: /ready to look over/ })).length).toBeGreaterThan(0);

    await fireEvent.press(tab(1));
    expect(screen.getByRole('button', { name: 'Plan this day' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See the steps' })).toBeNull();
  });

  it("shows another day's card as Plan this day while a different day is being planned", async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    world.jobs.j1 = status('j1', 6, 1, 'running', [[2, 'Planning Day 1 · Push']]);
    await open(world, { planning: jobOn(6, 1) });
    expect(await screen.findByRole('button', { name: /^Day 1 planning/ })).toBeOnTheScreen();

    await fireEvent.press(tab(3));
    expect(screen.getByRole('button', { name: 'Plan this day' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See the steps' })).toBeNull();
  });
});

describe('while the planner is on next week', () => {
  const done = () => makeWorld([{ ...PUSH, plan: 'ready' }, PULL, REST]);
  const text = "Week 6 is done. Start Week 7 when you're ready.";

  it('offers neither the Start Week card nor Start Week 7 now', async () => {
    const world = done();
    world.jobs.j1 = status('j1', 7, 1, 'running', [[2, 'Planning Day 1 · Push']]);
    await open(world, { completed: ['6:1', '6:2'], planning: jobOn(7, 1) });
    expect(await screen.findByRole('button', { name: /^Week 7 · Day 1 planning/ })).toBeOnTheScreen();

    expect(screen.queryByText(text)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Start Week 7' })).toBeNull();
    await menu();
    expect(inMenu('Start Week 7 now')).toBeNull();
    expect(inMenu('Add an off-plan exercise')).toBeOnTheScreen();
  });

  it('offers both again once that job has ended', async () => {
    const world = done();
    world.jobs.j1 = status('j1', 7, 1, 'done', [[2, 'Planning Day 1 · Push'], [50, 'Day 1 accepted: 3 exercises']]);
    await open(world, { completed: ['6:1', '6:2'], planning: jobOn(7, 1) });
    expect((await screen.findAllByRole('button', { name: /^Week 7 · Day 1.*ready to look over/ })).length).toBeGreaterThan(0);

    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start Week 7' })).toBeOnTheScreen();
    await menu();
    expect(inMenu('Start Week 7 now')).toBeOnTheScreen();
  });

  it("is not stopped by the planner being on this week's day", async () => {
    const world = done();
    world.jobs.j1 = status('j1', 6, 1, 'running', [[2, 'Planning Day 1 · Push']]);
    await open(world, { completed: ['6:1', '6:2'], planning: jobOn(6, 1) });
    expect(await screen.findByRole('button', { name: /^Day 1 planning/ })).toBeOnTheScreen();

    await menu();
    expect(inMenu('Start Week 7 now')).toBeOnTheScreen();
  });
});

describe('choosing from the ⋯ menu', () => {
  it('Add an off-plan exercise opens the picker for the selected day, and the menu is closed behind it', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    // The picker asks the server what the coach allows.
    const movements = async () => ({ day: 2, type: 'pull', movements: [{ patternId: 'face_pull', implements: ['pin_stack'] }], leftOut: [] });
    world.client = { ...world.client, movements } as unknown as Client;
    await open(world);
    await menu();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();

    await press('Add an off-plan exercise');
    expect(route()).toMatchObject({ name: 'OffPlan', params: { day: 2 } });
    expect(await screen.findByRole('header', { name: 'Add off-plan · Day 2' })).toBeOnTheScreen();

    await act(async () => appNavigation.goBack());
    expect(route()?.name).toBe('Week');
    menuIsClosed();
    expect(inMenu('Add an off-plan exercise')).toBeNull();
  });

  it('closes the menu when Re-plan is picked, leaving its question', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);
    await menu();
    await press('Re-plan Day 2');

    expect(screen.getByText('Plan Day 2 again from scratch?')).toBeOnTheScreen();
    expect(inMenu('Re-plan Day 2')).toBeNull();
    expect(inMenu('Add an off-plan exercise')).toBeNull();
    menuIsClosed();
  });

  it('closes the menu when Start Week is picked, leaving its question', async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);
    await menu();
    await press('Start Week 7 now');

    expect(screen.getByText('Start Week 7?')).toBeOnTheScreen();
    expect(inMenu('Start Week 7 now')).toBeNull();
    expect(inMenu('Add an off-plan exercise')).toBeNull();
    menuIsClosed();
  });

  it("offers an off-plan exercise on the day on show, not another day's", async () => {
    const world = makeWorld([PUSH, PULL, LEGS, REST]);
    await open(world);
    // An unplanned day has nothing to add an exercise to.
    await fireEvent.press(tab(1));
    await menu();
    expect(inMenu('Add an off-plan exercise')).toBeNull();
    expect(inMenu('Start Week 7 now')).toBeOnTheScreen();
  });
});

describe("on a week the server doesn't list", () => {
  it('offers no Re-plan and no Start Week, whatever the planner is doing', async () => {
    await AsyncStorage.clear();
    await AsyncStorage.multiSet([
      ['workouter:plan:3', JSON.stringify(validPlanJson)],
      ['workouter:weeks', JSON.stringify([3])],
      ['workouter:currentWeek', '3'],
      ['workouter:draft:3', JSON.stringify({ week: 3, generalNotes: '', exercises: {} })],
    ]);
    await renderApp({ ...emptyServer, job: async () => status('j1', 3, 1, 'done') } as unknown as Client);
    await screen.findByRole('header', { name: 'Week 3' });

    await menu();
    expect(inMenu('Add an off-plan exercise')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Re-plan/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Start Week/ })).toBeNull();
  });
});
