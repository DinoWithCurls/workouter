import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';

import { validPlan, validPlanJson } from '@/schema/__fixtures__/plan';
import { buildLogJson, type WeekDraft } from '@/store/log';
import { appNavigation, emptyServer, renderApp, teardownApp } from '@/test-app';
import { act, fireEvent, screen } from '@testing-library/react-native';

/**
 * Export this week's log, from Settings: the real app, the clipboard and the share
 * sheet faked. The week is the synthetic week 3: Day 1 is Lateral Raise and Shrug, Day 2
 * a Lat Pulldown, Day 3 a Leg Press and a Plank.
 */

const set = (weightKg: number) => ({ weightKg, reps: 12 });
const rated = (weightKg: number) => ({ sets: [set(weightKg), set(weightKg)], notes: '', difficulty: 'moderate' as const });
const unrated = (weightKg: number) => ({ sets: [set(weightKg)], notes: '' });

async function seed(exercises: Record<string, unknown>) {
  const draft = { week: 3, generalNotes: '', exercises };
  await AsyncStorage.clear();
  await AsyncStorage.multiSet([
    ['workouter:plan:3', JSON.stringify(validPlanJson)],
    ['workouter:weeks', JSON.stringify([3])],
    ['workouter:currentWeek', '3'],
    ['workouter:draft:3', JSON.stringify(draft)],
  ]);
  return draft as unknown as WeekDraft;
}

let copy: jest.SpyInstance;
const share = jest.mocked(Sharing.shareAsync);

beforeEach(() => {
  copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true);
  share.mockClear();
  share.mockResolvedValue(undefined);
});

afterEach(() => {
  copy.mockRestore();
  teardownApp();
});

async function openExport() {
  await renderApp(emptyServer);
  await screen.findByRole('header', { name: 'Week 3' });
  await act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Settings' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Export this week's log/ }));
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('with nothing logged', () => {
  it('says so, offers no format, and OK closes it', async () => {
    await seed({});
    await openExport();

    expect(screen.getByRole('header', { name: 'Nothing logged yet' })).toBeOnTheScreen();
    expect(screen.getByText('Log at least one set before exporting this week.')).toBeOnTheScreen();
    expect(screen.queryByText('Copy JSON')).toBeNull();
    expect(screen.queryByText('Share file')).toBeNull();

    await fireEvent.press(button('OK'));
    expect(screen.queryByText('Nothing logged yet')).toBeNull();
    expect(copy).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });

  it('counts an exercise with only a note as logged, so there is something to export', async () => {
    await seed({ '1:0': { sets: [], notes: 'machine taken' } });
    await openExport();

    expect(screen.queryByText('Nothing logged yet')).toBeNull();
    expect(screen.getByRole('header', { name: 'Export week 3' })).toBeOnTheScreen();
  });
});

describe('with sets logged and not rated', () => {
  it('names the one movement, in the singular', async () => {
    await seed({ '1:0': rated(5), '1:1': unrated(20) });
    await openExport();

    expect(screen.getByRole('header', { name: 'Rate how it felt first' })).toBeOnTheScreen();
    expect(
      screen.getByText(
        "1 exercise has sets logged but no difficulty rating: Shrug. That rating is what next week's plan is built on.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Copy JSON')).toBeNull();
  });

  it('names every movement, in the plural', async () => {
    await seed({ '1:0': unrated(5), '1:1': unrated(20), '2:0': rated(35) });
    await openExport();

    expect(
      screen.getByText(
        "2 exercises have sets logged but no difficulty rating: Lateral Raise, Shrug. That rating is what next week's plan is built on.",
      ),
    ).toBeOnTheScreen();
  });

  it('Take me there opens Logging on the first one, closing the dialog', async () => {
    await seed({ '1:0': rated(5), '2:0': unrated(35), '3:0': unrated(60) });
    await openExport();

    await fireEvent.press(button('Take me there'));

    expect(screen.getByRole('header', { name: 'Lat Pulldown' })).toBeOnTheScreen();
    expect(screen.queryByText('Rate how it felt first')).toBeNull();
    expect(appNavigation.getCurrentRoute()).toMatchObject({ name: 'Logging', params: { day: 2, exerciseIndex: 0 } });
  });

  it('offers no export until they are rated', async () => {
    await seed({ '1:0': unrated(5) });
    await openExport();

    expect(screen.queryByRole('button', { name: /^Copy JSON/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Share file/ })).toBeNull();
  });
});

describe('with everything rated', () => {
  it('counts one exercise across one day, in the singular', async () => {
    await seed({ '1:0': rated(5) });
    await openExport();

    expect(screen.getByRole('header', { name: 'Export week 3' })).toBeOnTheScreen();
    expect(screen.getByText("1 exercise across 1 day. Hand this back to Claude to get next week's plan.")).toBeOnTheScreen();
  });

  it('counts exercises across days, in the plural', async () => {
    await seed({ '1:0': rated(5), '1:1': rated(20), '2:0': rated(35) });
    await openExport();

    expect(screen.getByText("3 exercises across 2 days. Hand this back to Claude to get next week's plan.")).toBeOnTheScreen();
  });

  it('counts two exercises across one day', async () => {
    await seed({ '1:0': rated(5), '1:1': rated(20) });
    await openExport();

    expect(screen.getByText("2 exercises across 1 day. Hand this back to Claude to get next week's plan.")).toBeOnTheScreen();
  });

  it('says what file Share file would write', async () => {
    await seed({ '1:0': rated(5) });
    await openExport();

    expect(screen.getByText('workout-log-week-3.json')).toBeOnTheScreen();
  });

  it('Copy JSON closes the dialog, copies the week\'s log, and says Copied', async () => {
    const draft = await seed({ '1:0': rated(5), '1:1': rated(20), '2:0': rated(35) });
    await openExport();

    await fireEvent.press(button(/^Copy JSON/));

    expect(await screen.findByRole('header', { name: 'Copied' })).toBeOnTheScreen();
    expect(screen.queryByText('Export week 3')).toBeNull();
    expect(copy).toHaveBeenCalledTimes(1);
    const copied = JSON.parse(copy.mock.calls[0][0]);
    expect(copied).toEqual(buildLogJson(validPlan, draft, copied.loggedAt));
    expect(copied.days.map((d: { dayNumber: number }) => d.dayNumber)).toEqual([1, 2]);
    expect(share).not.toHaveBeenCalled();

    await fireEvent.press(button('Done'));
    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('Share file closes the dialog and opens the share sheet once', async () => {
    await seed({ '1:0': rated(5) });
    await openExport();

    await fireEvent.press(button(/^Share file/));

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith(
      expect.stringMatching(/workout-log-week-3\.json$/),
      expect.objectContaining({ dialogTitle: 'Week 3 log' }),
    );
    expect(screen.queryByText('Export week 3')).toBeNull();
    expect(screen.queryByText("Couldn't export")).toBeNull();
    expect(screen.queryByText('Copied')).toBeNull();
    expect(copy).not.toHaveBeenCalled();
  });

  it('a failed clipboard write says Couldn\'t export, and OK closes it', async () => {
    await seed({ '1:0': rated(5) });
    copy.mockRejectedValueOnce(new Error('no clipboard'));
    await openExport();

    await fireEvent.press(button(/^Copy JSON/));

    expect(await screen.findByRole('header', { name: "Couldn't export" })).toBeOnTheScreen();
    expect(screen.queryByText('Export week 3')).toBeNull();
    expect(screen.queryByText('Copied')).toBeNull();

    await fireEvent.press(button('OK'));
    expect(screen.queryByText("Couldn't export")).toBeNull();
  });

  it('a failed share says Couldn\'t export, and OK closes it', async () => {
    await seed({ '1:0': rated(5) });
    share.mockRejectedValueOnce(new Error('sheet failed'));
    await openExport();

    await fireEvent.press(button(/^Share file/));

    expect(await screen.findByRole('header', { name: "Couldn't export" })).toBeOnTheScreen();
    expect(screen.queryByText('Export week 3')).toBeNull();

    await fireEvent.press(button('OK'));
    expect(screen.queryByText("Couldn't export")).toBeNull();
  });

  it('Cancel closes the dialog without exporting', async () => {
    await seed({ '1:0': rated(5) });
    await openExport();

    await fireEvent.press(button('Cancel'));

    expect(screen.queryByText('Export week 3')).toBeNull();
    expect(copy).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });
});
