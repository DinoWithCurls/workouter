import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Client } from '@/api/client';
import type { Plan } from '@/schema';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import { appNavigation as navigation, emptyServer, renderApp, teardownApp } from '@/test-app';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

/**
 * First launch, end to end: the real navigator, look, store and sync, with only the
 * network faked. A server with no planned week sends him to You › Settings, where he
 * picks a look and pastes a plan, and the plan lands on Week.
 */

/** A server with no week until a plan is pasted, and then that plan as its week. */
function pastingServer(): Client {
  let stored: Plan | null = null;
  const week = () => stored!;
  return {
    ...emptyServer,
    weeks: async () => ({
      weeks: stored ? [{ week: week().week, plan: 'pasted', planDays: week().days.length, phase: week().phase, trainedDays: 0, sets: 0 }] : [],
    }),
    week: async () => ({
      week: week().week,
      phase: week().phase,
      days: week().days.map((d) => ({ day: d.dayNumber, type: 'push', label: d.label, plan: 'ready', log: 'none', offPlanAllowed: true })),
    }),
    dayPlan: async (_: number, day: number) => {
      // The server answers after a beat, so Week is seen loading on every run.
      await new Promise((r) => setTimeout(r, 20));
      const d = week().days.find((x) => x.dayNumber === day)!;
      return {
        day,
        label: d.label,
        source: 'pasted',
        exercises: d.exercises.map((e, i) => ({ ...e, slotId: `s${day}-${i}` })),
      };
    },
    dayLog: async () => null,
    checkPlan: async () => ({ findings: [] }),
    putPlan: async (_: number, plan: Plan) => {
      stored = plan;
      return { stored: true, findings: [] };
    },
  } as unknown as Client;
}

afterEach(teardownApp);

beforeEach(async () => {
  await AsyncStorage.clear();
});

async function launch() {
  const view = await renderApp(pastingServer());
  await screen.findByText('No plan yet');
  return view;
}

/**
 * The tab bar is a native view with no JS to press, so the tab change goes through
 * the navigator. Everything after it is pressed as he would press it.
 */
async function openYou() {
  await act(async () =>
    navigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }),
  );
}

const lookCard = (label: string) =>
  screen.getByRole('radio', { name: new RegExp(`^${label}\\.`) });

it('picks a look and pastes a plan from You › Settings, and the plan opens on Week', async () => {
  await launch();

  await openYou();
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen();

  // Floor is the first-launch look; choosing Ledger moves the selection and is kept.
  expect(lookCard('Floor')).toBeChecked();
  await fireEvent.press(lookCard('Ledger'));
  expect(lookCard('Ledger')).toBeChecked();
  expect(lookCard('Floor')).not.toBeChecked();
  await waitFor(async () => expect(await AsyncStorage.getItem('workouter.look')).toBe('ledger'));

  await fireEvent.press(screen.getByRole('button', { name: /Paste a plan/ }));
  expect(screen.getByRole('header', { name: 'Paste a plan' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Check the plan' })).toBeDisabled();

  await fireEvent.changeText(screen.getByLabelText('The plan, as JSON'), JSON.stringify(validPlanJson));
  await fireEvent.press(screen.getByRole('button', { name: 'Check the plan' }));
  await screen.findByText("The server's checks found nothing to flag.");
  await fireEvent.press(screen.getByRole('button', { name: 'Use this plan' }));

  // Back on Week. Between the empty state and the plan it reads the stored week from the
  // server (weeks, then the week, then each day), so the plan is waited for, not asserted.
  expect(await screen.findByRole('header', { name: 'Day 1 · Shoulders & Traps' })).toBeOnTheScreen();
  expect(navigation.getCurrentRoute()?.name).toBe('Week');
  expect(screen.queryByText('No plan yet')).not.toBeOnTheScreen();
});

it('keeps the chosen look across a restart', async () => {
  const first = await launch();
  await openYou();
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  await fireEvent.press(lookCard('Day colour'));
  await waitFor(async () => expect(await AsyncStorage.getItem('workouter.look')).toBe('day'));
  await first.unmount();
  teardownApp();

  await launch();
  await openYou();
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  expect(lookCard('Day colour')).toBeChecked();
});

it('goes back from Paste a plan to Settings, and from Settings to You', async () => {
  await launch();
  await openYou();
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  await fireEvent.press(screen.getByRole('button', { name: /Paste a plan/ }));

  await fireEvent.press(screen.getByRole('button', { name: 'Back to Settings' }));
  expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Back to You' }));
  expect(navigation.getCurrentRoute()?.name).toBe('YouHome');
});
