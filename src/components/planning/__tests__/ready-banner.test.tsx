import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import React from 'react';

import type { Arrival } from '@/sync/planning';
import { act, fireEvent, renderWithProviders, screen } from '@/test-utils';

import { ReadyBanner } from '../ready-banner';

/**
 * The banner on its own, with the planning provider and the navigator stood in for:
 * when a day arrives it drops in, and when it goes.
 */

let mockArrive: (arrival: Arrival) => void;

jest.mock('@/sync/planning', () => ({
  usePlanning: () => ({
    onArrival: (listener: (arrival: Arrival) => void) => {
      mockArrive = listener;
      return () => {};
    },
  }),
  useDayInfo: (week: number, day: number) => ({ title: `Week ${week} · Day ${day}` }),
}));

const navigation = (route: { name: string; params?: object }) => {
  const nav = { getCurrentRoute: jest.fn(() => route), navigate: jest.fn() };
  return { nav, ref: nav as unknown as NavigationContainerRefWithCurrent<ReactNavigation.RootParamList> };
};

const message = 'Week 7 · Day 3 is ready to look over';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('drops in with the day and what to do, and opens the plan when tapped', async () => {
  const { nav, ref } = navigation({ name: 'Tabs' });
  await renderWithProviders(<ReadyBanner navigation={ref} />);
  expect(screen.queryByText(message)).toBeNull();

  await act(async () => mockArrive({ week: 7, day: 3 }));
  expect(screen.getByText(message)).toBeOnTheScreen();
  expect(screen.getByText('Tap to see the plan')).toBeOnTheScreen();
  expect(screen.getByText('workouter · now')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: /is ready to look over/ }));
  expect(nav.navigate).toHaveBeenCalledWith('Review', { week: 7, day: 3 });
  expect(screen.queryByText(message)).toBeNull();
});

it('goes by itself after 6 seconds, not before', async () => {
  const { ref } = navigation({ name: 'Tabs' });
  await renderWithProviders(<ReadyBanner navigation={ref} />);
  await act(async () => mockArrive({ week: 7, day: 3 }));

  await act(async () => jest.advanceTimersByTime(5900));
  expect(screen.getByText(message)).toBeOnTheScreen();
  await act(async () => jest.advanceTimersByTime(200));
  expect(screen.queryByText(message)).toBeNull();
});

it("does not show for the day whose steps are open, but does for another day's", async () => {
  const { ref } = navigation({ name: 'Planning', params: { week: 7, day: 3 } });
  await renderWithProviders(<ReadyBanner navigation={ref} />);

  await act(async () => mockArrive({ week: 7, day: 3 }));
  expect(screen.queryByText(message)).toBeNull();

  await act(async () => mockArrive({ week: 7, day: 4 }));
  expect(screen.getByText('Week 7 · Day 4 is ready to look over')).toBeOnTheScreen();
});
