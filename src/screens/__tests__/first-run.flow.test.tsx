import AsyncStorage from '@react-native-async-storage/async-storage';

import { ApiError, type Client } from '@/api/client';
import type { JobStatus, Profile } from '@/api/schema';
import { localDate } from '@/store/profile-edit';
import { appNavigation, renderApp, teardownApp } from '@/test-app';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

/**
 * First run, end to end: the real app with the network faked. The server is the test:
 * whether it has a profile and weeks, and whether it takes the profile back.
 */

afterEach(teardownApp);
beforeEach(async () => {
  await AsyncStorage.clear();
});

/** A stored profile with what First run doesn't touch, in an order a rebuilt object wouldn't keep. */
const stored = (): Profile => ({
  zeta: { deep: [1, { kept: true }] },
  goals: ['build strength', 'Muscle'],
  body: { weightKg: 84, bodyFat: { pct: 18 }, trainingAge: 'on and off for about four years', heightCm: 178 },
  schedule: {
    daysPerWeek: 6,
    split: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'rest'],
    sessionBudget: { weekday: { minutes: 60, exercises: 5, sets: 3 }, saturday: { minutes: 90, exercises: 7, sets: 3 } },
  },
  openIssues: [{ id: 'knee-pain', text: 'Knee, pain.', severity: 3 }],
  availability: { awayUntil: '2026-10-20' },
});

const NO_PROFILE = new ApiError(404, 'no_profile', 'There is no profile yet.');

const running = (id: string): JobStatus => ({
  job: { id, kind: 'plan', week: 1, days: [1], backtest: false, status: 'running', spent: 0, createdAt: '2026-10-14T10:00:00Z', updatedAt: '2026-10-14T10:00:00Z' },
  days: [{ day: 1, accepted: false, tokens: 0 }],
  steps: [],
});

function makeServer({ profile, weeks = [] as number[] }: { profile: () => Promise<Profile>; weeks?: number[] }) {
  const putProfile = jest.fn(async (_: Profile) => {});
  const planDays = jest.fn(async (week: number, days: number[]) => ({
    ...running('j1').job,
    week,
    days,
    status: 'queued' as const,
  }));
  const client = {
    weeks: async () => ({ weeks: weeks.map((week) => ({ week, plan: 'generated', planDays: 0, phase: 'build', trainedDays: 0, sets: 0 })) }),
    week: async (week: number) => ({ week, phase: 'build', days: [] }),
    dayPlan: async () => null,
    dayLog: async () => null,
    profile,
    profileView: async () => ({ profile: {}, names: {} }),
    putProfile,
    planDays,
    job: async (id: string) => running(id),
  } as unknown as Client;
  return { client, putProfile, planDays };
}

const route = () => appNavigation.getCurrentRoute();
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const next = () => press('Next');
const start = () => press('Start');
const settle = () => act(async () => {});

async function openFromSettings() {
  await act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
  await press('Settings');
  await press(/Run first-time setup/);
  await screen.findByRole('header', { name: 'workouter' });
}

describe('when the profile cannot be read', () => {
  it('says so, asks again on Try again, and Cancel goes back', async () => {
    // A refusal, so the query fails at once rather than after its retries.
    const profile = jest.fn().mockRejectedValue(new ApiError(401, 'unauthorized', 'Not allowed.'));
    const { client } = makeServer({ profile });
    await renderApp(client);
    await act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
    await press('Settings');
    await press(/Run first-time setup/);

    expect(await screen.findByText("Can't reach the server to read your profile.")).toBeOnTheScreen();
    const asked = profile.mock.calls.length;
    await press('Try again');
    await waitFor(() => expect(profile.mock.calls.length).toBeGreaterThan(asked));
    await press('Cancel');
    await waitFor(() => expect(route()?.name).toBe('Settings'));
  });
});

describe('when it opens by itself', () => {
  it('opens on launch when the server has no profile, and Cancel leaves it without writing', async () => {
    const { client, putProfile } = makeServer({ profile: () => Promise.reject(NO_PROFILE) });
    await renderApp(client);

    expect(await screen.findByRole('header', { name: 'workouter' })).toBeOnTheScreen();
    expect(route()?.name).toBe('FirstRun');
    expect(screen.getByText(/A logbook with a coach attached/)).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Step 1 of 7' })).toBeOnTheScreen();

    await press('Cancel');

    await waitFor(() => expect(route()?.name).toBe('Week'));
    expect(putProfile).not.toHaveBeenCalled();
    // And it does not come back when the user moves about.
    await act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
    await act(async () => appNavigation.navigate('Tabs', { screen: 'Week' }));
    await settle();
    expect(route()?.name).toBe('Week');
  });

  it.each([
    ['offline', new ApiError(0, 'offline', 'Network request failed')],
    ['down', new ApiError(503, 'http_503', 'Service Unavailable')],
    ['refusing', new ApiError(401, 'unauthorized', 'Not allowed.')],
    ['another 404', new ApiError(404, 'not_found', 'No such route.')],
  ])('never opens when the server is %s', async (_, error) => {
    const profile = jest.fn().mockRejectedValue(error);
    const { client } = makeServer({ profile });
    await renderApp(client);

    await waitFor(() => expect(profile).toHaveBeenCalled());
    await settle();
    await settle();
    expect(screen.queryByRole('header', { name: 'workouter' })).toBeNull();
    expect(route()?.name).toBe('Week');
    expect(screen.getByText('No plan yet')).toBeOnTheScreen();
  });

  it('does not open when the server has a profile, however empty', async () => {
    const profile = jest.fn().mockResolvedValue({});
    const { client } = makeServer({ profile });
    await renderApp(client);

    await waitFor(() => expect(profile).toHaveBeenCalled());
    await settle();
    expect(route()?.name).toBe('Week');
  });
});

describe('from Settings, on a stored profile', () => {
  it('starts from what the server says now, not a profile cached from before', async () => {
    let profile = stored();
    const { client } = makeServer({ profile: async () => (profile ? profile : Promise.reject(NO_PROFILE)), weeks: [8] });
    await renderApp(client);
    // You reads the profile, so it is cached; then the server loses it.
    await act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
    await settle();
    profile = null as unknown as Profile;
    await press('Settings');
    await press(/Run first-time setup/);
    await screen.findByRole('header', { name: 'workouter' });

    await start();
    expect(screen.queryByRole('checkbox', { name: 'build strength' })).toBeNull();
    await next();
    expect(screen.queryByRole('radio', { name: 'on and off for about four years' })).toBeNull();
  });

  it('starts every step at the stored value, and with no taps saves the stored document as it was', async () => {
    const { client, putProfile, planDays } = makeServer({ profile: async () => stored(), weeks: [8] });
    await renderApp(client);
    await openFromSettings();

    await start();
    expect(screen.getByRole('header', { name: 'What are you training for?' })).toBeOnTheScreen();
    // A stored goal in the user's own words is an option of its own, selected, and counts as one of the three.
    expect(screen.getByRole('checkbox', { name: 'build strength' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Muscle' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Strength' })).not.toBeChecked();

    await next();
    expect(screen.getByRole('radio', { name: 'on and off for about four years' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'About a year' })).not.toBeChecked();

    await next();
    expect(screen.getByRole('radio', { name: '6 days' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Push, Pull, Legs ×2' })).toBeChecked();
    expect(screen.getByLabelText('Time per day 60 min')).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'One longer day' })).toBeChecked();
    expect(screen.getByLabelText('Last day 90 min')).toBeOnTheScreen();

    await next();
    expect(screen.getByLabelText('Height 178 cm')).toBeOnTheScreen();
    expect(screen.getByLabelText('Bodyweight 84 kg')).toBeOnTheScreen();

    await next();
    expect(screen.getByRole('header', { name: 'Anything hurting?' })).toBeOnTheScreen();
    await next();
    // The server has a week, so this saves and plans nothing.
    expect(screen.getByRole('header', { name: 'Ready to save' })).toBeOnTheScreen();
    expect(screen.getByText('build strength, Muscle')).toBeOnTheScreen();
    await press('Save');

    await waitFor(() => expect(putProfile).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(putProfile.mock.calls[0][0])).toBe(JSON.stringify(stored()));
    await waitFor(() => expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen());
    expect(route()?.name).toBe('Settings');
    expect(planDays).not.toHaveBeenCalled();
  });

  it('saves only what was changed: the days and their split, with everything else as it was', async () => {
    const { client, putProfile } = makeServer({ profile: async () => stored(), weeks: [8] });
    await renderApp(client);
    await openFromSettings();

    await start();
    await next();
    await next();
    await fireEvent.press(screen.getByRole('radio', { name: '4 days' }));
    expect(screen.getByRole('radio', { name: 'Push, Pull, Legs, Push' })).toBeChecked();
    await next();
    await next();
    await next();
    expect(screen.getByText('4 days · Push, Pull, Legs, Push')).toBeOnTheScreen();
    await press('Save');

    await waitFor(() => expect(putProfile).toHaveBeenCalledTimes(1));
    const expected = stored();
    expected.schedule!.daysPerWeek = 4;
    expected.schedule!.split = ['push', 'pull', 'legs', 'push', 'rest', 'rest', 'rest'];
    expect(JSON.stringify(putProfile.mock.calls[0][0])).toBe(JSON.stringify(expected));
  });

  it('dates what hurts to the newest planned week, and adds it after the issues already there', async () => {
    const { client, putProfile } = makeServer({ profile: async () => stored(), weeks: [8] });
    // Week 8 has planned days, which is what makes it the week now.
    client.weeks = async () => ({ weeks: [{ week: 8, plan: 'generated', planDays: 3, phase: 'build', trainedDays: 0, sets: 0 }] });
    await renderApp(client);
    await openFromSettings();

    await start();
    for (let i = 0; i < 4; i++) await next();
    await fireEvent.press(screen.getByRole('radio', { name: 'Elbow' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Pain' }));
    await press('Tell the coach');
    await next();
    await press('Save');

    await waitFor(() => expect(putProfile).toHaveBeenCalledTimes(1));
    const issues = putProfile.mock.calls[0][0].openIssues as { id: string; week: number; fromWeek: number }[];
    expect(issues.map((i) => i.id)).toEqual(['knee-pain', `elbow-pain-${localDate(new Date())}`]);
    expect(issues[1]).toMatchObject({ week: 8, fromWeek: 8 });
  });

  it('Back goes a step back on every step with the answers kept, and Cancel on the first leaves, writing nothing', async () => {
    const { client, putProfile } = makeServer({ profile: async () => stored(), weeks: [8] });
    await renderApp(client);
    await openFromSettings();

    await start();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Strength' }));
    await next();
    await next();
    await press('Back');
    await press('Back');
    expect(screen.getByRole('header', { name: 'What are you training for?' })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Strength' })).toBeChecked();
    await press('Back');
    expect(screen.getByRole('progressbar', { name: 'Step 1 of 7' })).toBeOnTheScreen();

    await press('Cancel');
    await waitFor(() => expect(route()?.name).toBe('Settings'));
    expect(putProfile).not.toHaveBeenCalled();
  });

  it('keeps every answer and says why when the server will not take the profile, and saves on the next try', async () => {
    const { client, putProfile } = makeServer({ profile: async () => stored(), weeks: [8] });
    putProfile
      .mockRejectedValueOnce(new ApiError(0, 'offline', 'Network request failed'))
      .mockRejectedValueOnce(new ApiError(422, 'invalid', 'A goal is over 2000 characters.'))
      .mockRejectedValueOnce(new ApiError(500, 'http_500', 'boom'));
    await renderApp(client);
    await openFromSettings();

    await start();
    await next();
    await next();
    await fireEvent.press(screen.getByRole('radio', { name: '5 days' }));
    await next();
    await next();
    await next();
    expect(screen.getByRole('header', { name: 'Ready to save' })).toBeOnTheScreen();

    await press('Save');
    expect(await screen.findByText(/reach the server, so nothing was saved/)).toBeOnTheScreen();
    await press('Save');
    expect(await screen.findByText('A goal is over 2000 characters.')).toBeOnTheScreen();
    await press('Save');
    expect(await screen.findByText(/The server had a problem/)).toBeOnTheScreen();
    expect(route()?.name).toBe('FirstRun');
    expect(screen.getByText('5 days · Push, Pull, Legs, Push, Pull')).toBeOnTheScreen();

    await press('Save');
    await waitFor(() => expect(route()?.name).toBe('Settings'));
    expect(putProfile).toHaveBeenCalledTimes(4);
    expect(putProfile.mock.calls[3][0].schedule?.daysPerWeek).toBe(5);
  });
});

describe('with no profile and no week', () => {
  it('saves a profile of just the answers, what hurts included, and starts planning Week 1, Day 1', async () => {
    const today = localDate(new Date());
    const { client, putProfile, planDays } = makeServer({ profile: () => Promise.reject(NO_PROFILE) });
    await renderApp(client);
    await screen.findByRole('header', { name: 'workouter' });

    await start();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Strength' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Fat loss' }));
    await next();
    await fireEvent.press(screen.getByRole('radio', { name: 'Under a year' }));
    await next();
    await fireEvent.press(screen.getByRole('radio', { name: '3 days' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Push, Pull, Legs' }));
    await next();
    await next();
    // What hurts is told before Day 1 is planned, so the plan already knows it.
    expect(screen.getByRole('header', { name: 'Anything hurting?' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tell the coach' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Pain' }));
    expect(screen.getByRole('button', { name: 'Tell the coach' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Knee' }));
    await press('Tell the coach');
    await fireEvent.press(screen.getByRole('radio', { name: 'Shoulder' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Tight' }));
    await press('Tell the coach');
    await press('Remove Shoulder, tight');
    expect(screen.getByText('Knee, pain')).toBeOnTheScreen();
    await next();
    expect(screen.getByRole('header', { name: 'Ready to plan Day 1' })).toBeOnTheScreen();
    expect(screen.getByText('Strength, Fat loss')).toBeOnTheScreen();
    expect(screen.getByText('Knee, pain')).toBeOnTheScreen();
    expect(screen.getByText('3 days · Push, Pull, Legs')).toBeOnTheScreen();
    await press('Plan Day 1');

    await waitFor(() => expect(putProfile).toHaveBeenCalledTimes(1));
    expect(putProfile.mock.calls[0][0]).toEqual({
      goals: ['Strength', 'Fat loss'],
      body: { trainingAge: 'Under a year', heightCm: 170, weightKg: 70 },
      schedule: {
        daysPerWeek: 3,
        split: ['push', 'pull', 'legs', 'rest', 'rest', 'rest', 'rest'],
        sessionBudget: { weekday: { minutes: 60, exercises: 5, sets: 3 }, saturday: { minutes: 60, exercises: 5, sets: 3 } },
      },
      openIssues: [{ id: `knee-pain-${today}`, reported: today, week: 1, fromWeek: 1, text: 'Knee, pain.' }],
    });
    await waitFor(() => expect(planDays).toHaveBeenCalledTimes(1));
    expect(planDays.mock.calls[0].slice(0, 2)).toEqual([1, [1]]);
    await waitFor(() => expect(route()).toMatchObject({ name: 'Planning', params: { week: 1, day: 1 } }));
  });

  it('stays on Ready, with the profile saved, when planning will not start', async () => {
    const { client, putProfile, planDays } = makeServer({ profile: () => Promise.reject(NO_PROFILE) });
    planDays.mockRejectedValueOnce(new ApiError(429, 'daily_budget', "Today's planning budget is used up."));
    await renderApp(client);
    await screen.findByRole('header', { name: 'workouter' });
    await start();
    for (let i = 0; i < 5; i++) await next();

    await press('Plan Day 1');

    expect(await screen.findByText("Today's planning budget is used up.")).toBeOnTheScreen();
    expect(putProfile).toHaveBeenCalledTimes(1);
    expect(route()?.name).toBe('FirstRun');
  });
});
