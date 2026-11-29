import type { Plan } from '@/schema';
import { validPlan } from '@/schema/__fixtures__/plan';
import WeekScreen from '@/screens/week';
import { retrySends } from '@/sync/server-sync';
import { emptyWeekDraft, exerciseKey, type WeekDraft } from '@/store/log';
import { fireEvent, renderWithProviders } from '@/test/render';

/**
 * The store is mocked so the *screen* can be driven directly: what matters here is
 * which day it lands on when the plan underneath it changes, and that is a
 * question about the screen's own state, not about persistence.
 */
let mockStoreState: { ready: boolean; plan: Plan | null; draft: WeekDraft | null };

jest.mock('@/store/store', () => ({
  useStore: () => mockStoreState,
  useStoreActions: () => ({ completeDay: jest.fn() }),
}));

let mockServer: { status: 'loading' | 'error' | 'empty' | 'ready'; retry: jest.Mock };

let mockFailure: 'failed' | 'offline' | 'refused' | null = null;
let mockRefused = false;
let mockCompleted = false;

jest.mock('@/sync/server-sync', () => ({
  useServerStatus: () => mockServer,
  useSendFailure: () => mockFailure,
  useDayCompleted: () => mockCompleted,
  useSendLock: () => ({ locked: false, start: jest.fn() }),
  useServerDays: () => undefined,
  useIsServerWeek: () => false,
  retrySends: jest.fn(),
}));

jest.mock('@/api/refused', () => ({
  ...jest.requireActual('@/api/refused'),
  usePhoneRefused: () => mockRefused,
}));

jest.mock('@/sync/planning', () => ({
  usePlanning: () => ({ entries: {} }),
  useJobOutcome: () => ({ entry: undefined, status: undefined, outcome: { kind: 'running', steps: [] } }),
  useStartPlanning: () => ({ run: jest.fn(), dialog: null }),
}));

beforeEach(() => {
  mockServer = { status: 'ready', retry: jest.fn() };
  mockRefused = false;
  (retrySends as jest.Mock).mockClear();
});

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
  useIsFocused: () => true,
}));

/** Week 5's plan, with days 1 and 2 fully logged so the screen opens on day 3. */
function partlyTrained(): WeekDraft {
  const draft = emptyWeekDraft(validPlan.week);
  for (const day of validPlan.days.slice(0, 2)) {
    day.exercises.forEach((_, i) => {
      draft.exercises[exerciseKey(day.dayNumber, i)] = {
        sets: [],
        outcome: 'completed',
        notes: '',
      };
    });
  }
  return draft;
}

/** A fresh plan for the following week — nothing logged against it yet. */
const nextWeek: Plan = { ...validPlan, week: validPlan.week + 1 };

describe('WeekScreen day selection', () => {
  it('opens on the first day that is not finished', async () => {
    mockStoreState = { ready: true, plan: validPlan, draft: partlyTrained() };
    const { getByRole } = await renderWithProviders(<WeekScreen />);

    expect(getByRole('header', { name: 'Day 3 · Legs & Core' })).toBeTruthy(); // the first unfinished
  });

  /**
   * The screen opens on the first unfinished session. That is seeded once, in a
   * `useState` initializer, so importing next week's plan while the screen is mounted
   * must remount `Week` (it is keyed on the week) or the old day stays selected.
   */
  it('lands on day 1 of a freshly imported week', async () => {
    mockStoreState = { ready: true, plan: validPlan, draft: partlyTrained() };
    const { rerender, getByRole } = await renderWithProviders(<WeekScreen />);

    expect(getByRole('header', { name: 'Day 3 · Legs & Core' })).toBeTruthy();

    // What `importPlan` does: swap the plan and hand back an empty draft.
    mockStoreState = { ready: true, plan: nextWeek, draft: emptyWeekDraft(nextWeek.week) };
    await rerender(<WeekScreen />);

    expect(getByRole('header', { name: `Week ${nextWeek.week}` })).toBeTruthy();

    // Nothing is logged against the new week, so day 1 is the first unfinished one.
    expect(getByRole('header', { name: 'Day 1 · Shoulders & Traps' })).toBeTruthy();
  });
});

/**
 * A phone with no plan saved: a fresh install, before it has heard from the server.
 * What it shows is whatever the server says.
 */
describe('WeekScreen with nothing on the phone', () => {
  beforeEach(() => {
    mockStoreState = { ready: true, plan: null, draft: null };
  });

  it('waits for the server while it is being read', async () => {
    mockServer.status = 'loading';
    const { getByText } = await renderWithProviders(<WeekScreen />);
    expect(getByText('Getting your week')).toBeTruthy();
  });

  it('says when the server cannot be reached, and tries again on a tap', async () => {
    mockServer.status = 'error';
    const { getByText } = await renderWithProviders(<WeekScreen />);
    expect(getByText("Can't reach the server")).toBeTruthy();
    await fireEvent.press(getByText('TRY AGAIN'));
    expect(mockServer.retry).toHaveBeenCalled();
  });

  it('says the server does not know the phone, and tries again on a tap', async () => {
    mockServer.status = 'error';
    mockRefused = true;
    const { getByText, queryByText } = await renderWithProviders(<WeekScreen />);
    expect(getByText("This app is set up for another phone")).toBeTruthy();
    expect(getByText('Anything you log here stays on this phone.')).toBeTruthy();
    expect(queryByText(/wctl|sudo/)).toBeNull();
    expect(queryByText("Can't reach the server")).toBeNull();
    await fireEvent.press(getByText('TRY AGAIN'));
    expect(mockServer.retry).toHaveBeenCalled();
  });

  it('offers the import when the server has nothing planned', async () => {
    mockServer.status = 'empty';
    const { getByText } = await renderWithProviders(<WeekScreen />);
    expect(getByText('No plan yet')).toBeTruthy();
    expect(getByText('PASTE A PLAN')).toBeTruthy();
  });

  it('draws both answers as buttons, so a screen reader says what they are', async () => {
    mockServer.status = 'error';
    const { getByRole, rerender } = await renderWithProviders(<WeekScreen />);
    await fireEvent.press(getByRole('button', { name: 'TRY AGAIN' }));
    expect(mockServer.retry).toHaveBeenCalled();

    mockServer.status = 'empty';
    await rerender(<WeekScreen />);
    await fireEvent.press(getByRole('button', { name: 'PASTE A PLAN' }));
    expect(mockNavigate).toHaveBeenCalledWith('PasteAPlan');
  });
});

/** A completed day whose sets haven't reached the server. */
describe('WeekScreen after a day is completed', () => {
  beforeEach(() => {
    mockStoreState = { ready: true, plan: validPlan, draft: partlyTrained() };
    mockCompleted = true;
  });
  afterEach(() => {
    mockFailure = null;
    mockCompleted = false;
  });

  it('offers Retry when the send failed', async () => {
    mockFailure = 'failed';
    const { getByRole, getByText } = await renderWithProviders(<WeekScreen />);
    expect(getByText("Couldn't send Day 3's sets. Trying again on its own.")).toBeTruthy();
    expect(getByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it('offers nothing to press while it waits for signal', async () => {
    mockFailure = 'offline';
    const { queryByRole, getByText } = await renderWithProviders(<WeekScreen />);
    expect(getByText("Day 3's sets are saved on this phone. They'll send on their own when there's signal.")).toBeTruthy();
    expect(queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('says so once, with Retry, when the day itself was refused', async () => {
    mockFailure = 'refused';
    mockRefused = true;
    const { getAllByText, getByRole } = await renderWithProviders(<WeekScreen />);
    expect(getAllByText(/This app is set up for another phone\./)).toHaveLength(1);
    await fireEvent.press(getByRole('button', { name: 'Retry' }));
    expect(retrySends).toHaveBeenCalled();
  });
});

/** A phone that holds a plan, refused by the server. */
describe('WeekScreen with a plan and a refused phone', () => {
  beforeEach(() => {
    mockStoreState = { ready: true, plan: validPlan, draft: partlyTrained() };
    mockRefused = true;
  });

  it('shows the plan with a notice above the day, and Retry reads the server again', async () => {
    const { getByText, getByRole } = await renderWithProviders(<WeekScreen />);
    expect(getByText(/This app is set up for another phone\. Sets you log wait on this phone\./)).toBeTruthy();
    expect(getByRole('header', { name: `Week ${validPlan.week}` })).toBeTruthy();
    await fireEvent.press(getByRole('button', { name: 'Retry' }));
    expect(mockServer.retry).toHaveBeenCalled();
    expect(retrySends).toHaveBeenCalled();
  });

  it('shows no notice once the phone is let in', async () => {
    mockRefused = false;
    const { queryByText } = await renderWithProviders(<WeekScreen />);
    expect(queryByText(/set up for another phone/)).toBeNull();
  });
});
