import AsyncStorage from '@react-native-async-storage/async-storage';

import { StyleSheet } from 'react-native';
import { onlineManager } from '@tanstack/react-query';

import { ApiError, type Client } from '@/api/client';
import type { Profile } from '@/api/schema';
import { appNavigation, emptyServer, renderApp, teardownApp } from '@/test-app';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

/**
 * Editing on You, end to end: the real app, with a server that keeps a profile
 * document, records every PUT, and answers the view with ids in prose turned into
 * names. Each control is pressed and the document it sends is checked whole, then
 * the screen is checked for the new value after the page has read it again.
 *
 * Today is 11 Oct 2026 (the phone's calendar). Only the date is faked: the timers
 * the app and the testing library wait on keep running.
 */

const TODAY = new Date(2026, 9, 11, 12, 0, 0);

beforeEach(() => {
  jest.useFakeTimers({
    now: TODAY,
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance', 'hrtime', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback'],
  });
});

afterEach(() => {
  teardownApp();
  jest.useRealTimers();
});

/** The stored profile, with keys the app has no schema for at every level. */
const stored = (): Profile => ({
  version: 7,
  body: { heightCm: 180, weightKg: 80, trainingAge: 'two years', bodyFat: { pct: 18 } },
  goals: ['build strength', 'run a 10k'],
  schedule: {
    split: ['push', 'pull', 'legs', 'rest'],
    daysPerWeek: 3,
    sessionBudget: { weekday: { minutes: 60, warmup: 10 }, saturday: { minutes: 90 } },
    preferredTime: 'evening',
  },
  holds: [
    { id: 'hold-all', said: '2026-10-03', level: 'hold', scope: 'everything', text: 'No increases for now.', endsWhen: 'he says so', origin: { by: 'chat' } },
  ],
  openIssues: [
    {
      id: 'sore-shoulder-2026-10',
      reported: '2026-10-02',
      week: 6,
      text: 'Shoulder aches on seated_chest_press.',
      handling: 'Hold seated_chest_press loads.',
      clearsWhen: 'Two sessions without it.',
      observedOn: ['seated_chest_press'],
      severity: { score: 3 },
    },
    { id: 'tight-hip-2026-10', reported: '2026-10-05', text: 'Hip is tight.', extra: true },
  ],
  excludedMovements: [
    { patternId: 'deadlift', reason: 'Lower back.', since: { week: 2 } },
    { patternId: 'leg_press', reason: 'Knee.' },
  ],
  deferredInPractice: { patternIds: ['goblet_squat'], handling: 'Never first.' },
  retiredIssues: [{ id: 'old-wrist', text: 'Wrist sore.', retired: '2026-09-01', why: 'It settled.' }],
  riskNotes: { medical: ['kept as is'] },
});

const NAMES: Record<string, string> = {
  seated_chest_press: 'Machine Chest Press',
  deadlift: 'Conventional Deadlift',
  leg_press: 'Sled Leg Press',
  goblet_squat: 'Goblet Squat',
};

/** The view as the server makes it: ids inside prose become names, a string that is an id stays. */
function viewOf(v: unknown): unknown {
  if (typeof v === 'string') {
    if (v in NAMES) return v;
    return Object.entries(NAMES).reduce((s, [id, name]) => s.split(id).join(name), v);
  }
  if (Array.isArray(v)) return v.map(viewOf);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, viewOf(x)]));
  return v;
}

/** A server holding one profile: reads give the document as kept, a PUT replaces it. */
function profileServer(initial: Profile = stored()) {
  const state = { doc: initial, puts: [] as Profile[], reads: 0, viewReads: 0, failWith: null as Error | null };
  const client = {
    ...emptyServer,
    profile: async () => {
      state.reads += 1;
      return structuredClone(state.doc);
    },
    profileView: async () => {
      state.viewReads += 1;
      return { profile: viewOf(state.doc) as Profile, names: NAMES };
    },
    putProfile: async (doc: Profile) => {
      if (state.failWith) throw state.failWith;
      state.puts.push(structuredClone(doc));
      state.doc = structuredClone(doc);
    },
  } as unknown as Client;
  return { state, client };
}

const openYou = () => act(async () => appNavigation.navigate('Tabs', { screen: 'You', params: { screen: 'YouHome' } }));

async function start(server = profileServer()) {
  await AsyncStorage.clear();
  await renderApp(server.client);
  await openYou();
  await screen.findByRole('header', { name: 'Right now' });
  return server;
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const save = () => press('Save');
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

/** The one document sent, whole and in key order, compared with what it should be. */
function expectPut(server: { state: { puts: Profile[] } }, expected: Profile) {
  expect(server.state.puts).toHaveLength(1);
  expect(JSON.stringify(server.state.puts[0])).toBe(JSON.stringify(expected));
}

/** `stored()` with `change` applied: the document an edit should send. */
const expected = (change: (d: Profile) => void) => {
  const d = stored();
  change(d);
  return d;
};

const card = (title: string) => screen.getByRole('header', { name: title }).parent!;

describe('the page', () => {
  it('has Right now and Always, with the buttons each card is meant to carry', async () => {
    await start();

    expect(screen.getByRole('header', { name: 'Right now' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Always' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'What’s shaping my training' })).toBeNull();

    // Right now: holds, issues, then time away; Always: never planned, never first.
    const order = screen.getAllByRole('header').map((h) => h.props.children);
    expect(order).toEqual(
      expect.arrayContaining(['Right now', 'No increases for now.', 'Sore shoulder', 'Tight hip', 'Always', 'Conventional Deadlift', 'Sled Leg Press', 'Goblet Squat', 'Profile']),
    );
    expect(order.indexOf('No increases for now.')).toBeLessThan(order.indexOf('Sore shoulder'));
    expect(order.indexOf('Tight hip')).toBeLessThan(order.indexOf('Always'));
    expect(order.indexOf('Always')).toBeLessThan(order.indexOf('Conventional Deadlift'));
    expect(order.indexOf('Goblet Squat')).toBeLessThan(order.indexOf('Profile'));
    expect(screen.getByText('Away · not set')).toBeOnTheScreen();

    expect(within(card('Sore shoulder')).getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual([
      'Edit: Sore shoulder',
      'It’s cleared: Sore shoulder',
    ]);
    expect(within(card('No increases for now.')).getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual(['Edit: No increases for now.']);
    expect(within(card('Conventional Deadlift')).getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual([
      'Allow it again: Conventional Deadlift',
    ]);
    // Never first has no buttons, and neither has a cleared card.
    expect(within(card('Goblet Squat')).queryAllByRole('button')).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Cleared (1)' }));
    expect(within(card('Old wrist')).queryAllByRole('button')).toHaveLength(0);

    // Later phases.
    expect(screen.queryByRole('button', { name: 'Something hurts' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a hold' })).toBeNull();
  });

  it('draws names from the server’s view, where an id sits inside a sentence', async () => {
    await start();
    const shoulder = card('Sore shoulder');
    expect(within(shoulder).getByText('What Shoulder aches on Machine Chest Press.')).toBeOnTheScreen();
    expect(within(shoulder).getByText('Affects Machine Chest Press')).toBeOnTheScreen();
    expect(within(shoulder).getByText('The coach Hold Machine Chest Press loads.')).toBeOnTheScreen();
    expect(screen.queryByText(/seated_chest_press/)).toBeNull();
    // Exact-id references take the name from `names`, not the bundled library's.
    expect(screen.getByRole('header', { name: 'Conventional Deadlift' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Deadlift' })).toBeNull();
  });

  it('shows no buttons until it has the stored profile to start from', async () => {
    const server = profileServer();
    server.client.profile = () => Promise.reject(new ApiError(403, 'forbidden', 'no'));
    await AsyncStorage.clear();
    await renderApp(server.client);
    await openYou();
    // The view arrives; the stored profile does not.
    expect(await screen.findByRole('header', { name: 'Sore shoulder' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Edit/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add time away' })).toBeNull();
    expect(screen.getByText('Bodyweight')).toBeOnTheScreen();
  });
});

describe('a text field in a sheet', () => {
  it('is drawn as a box: a ring, and a fill other than the sheet’s own', async () => {
    await start();
    await press('Edit: Sore shoulder');
    const style = StyleSheet.flatten(screen.getByLabelText('What').props.style);
    expect(style).toMatchObject({ borderWidth: 1.5 });
    expect(style.borderColor).toBeTruthy();
    expect(style.backgroundColor).toBeTruthy();
    expect(style).toMatchObject({ fontSize: 16, paddingHorizontal: 14 });
  });
});

describe('Edit on an issue', () => {
  it('saves the new text and when it clears, changes only those, and shows them after the page reads again', async () => {
    const server = await start();
    await press('Edit: Sore shoulder');

    expect(screen.getByRole('header', { name: 'Edit issue' })).toBeOnTheScreen();
    // The sheet starts from the stored words, ids and all, not the view's names.
    expect(screen.getByLabelText('What').props.value).toBe('Shoulder aches on seated_chest_press.');
    expect(screen.getByLabelText('Clears when').props.value).toBe('Two sessions without it.');
    // Nothing to save until something changes.
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await type('What', 'Right shoulder aches on pressing.');
    await type('Clears when', 'A week without it.');
    const readsBefore = server.state.reads;
    await save();

    await waitFor(() => expect(screen.queryByRole('header', { name: 'Edit issue' })).toBeNull());
    expectPut(
      server,
      expected((d) => {
        Object.assign(d.openIssues![0], { text: 'Right shoulder aches on pressing.', clearsWhen: 'A week without it.' });
      }),
    );
    expect(server.state.reads).toBeGreaterThan(readsBefore);
    expect(within(card('Sore shoulder')).getByText('What Right shoulder aches on pressing.')).toBeOnTheScreen();
    expect(within(card('Sore shoulder')).getByText('Clears when A week without it.')).toBeOnTheScreen();
  });

  it('keeps an id in the words when only the other field changes', async () => {
    const server = await start();
    await press('Edit: Sore shoulder');
    await type('Clears when', '');
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Edit issue' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        delete d.openIssues![0].clearsWhen;
      }),
    );
    expect(server.state.puts[0].openIssues![0].text).toBe('Shoulder aches on seated_chest_press.');
    expect(within(card('Sore shoulder')).queryByText(/Clears when/)).toBeNull();
  });

  it('does not let a blank text be saved, and Close leaves it unchanged', async () => {
    const server = await start();
    await press('Edit: Sore shoulder');
    await type('What', '   ');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await press('Close');
    expect(screen.queryByRole('header', { name: 'Edit issue' })).toBeNull();
    expect(server.state.puts).toHaveLength(0);
  });
});

describe('It’s cleared', () => {
  it('moves the issue to Cleared with the day and the reason, keeping every field it had', async () => {
    const server = await start();
    await press('It’s cleared: Sore shoulder');

    expect(screen.getByRole('header', { name: 'It’s cleared' })).toBeOnTheScreen();
    await type('Why (optional)', 'Two sessions without it.');
    await press('Move to Cleared');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'It’s cleared' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        const [shoulder, hip] = d.openIssues!;
        d.openIssues = [hip];
        d.retiredIssues!.push({ ...shoulder, retired: '2026-10-11', why: 'Two sessions without it.' });
      }),
    );
    expect(screen.queryByRole('header', { name: 'Sore shoulder' })).toBeNull();
    expect(screen.getByRole('header', { name: 'Tight hip' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cleared (2)' }));
    expect(within(card('Sore shoulder')).getByText('Why Two sessions without it.')).toBeOnTheScreen();
    expect(within(card('Sore shoulder')).getByText('11 Oct')).toBeOnTheScreen();
  });

  it('moves it with no reason when none is given', async () => {
    const server = await start();
    await press('It’s cleared: Tight hip');
    await press('Move to Cleared');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Tight hip' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        const [shoulder, hip] = d.openIssues!;
        d.openIssues = [shoulder];
        d.retiredIssues!.push({ ...hip, retired: '2026-10-11' });
      }),
    );
    expect(server.state.puts[0].retiredIssues![1]).not.toHaveProperty('why');
    await fireEvent.press(screen.getByRole('button', { name: 'Cleared (2)' }));
    expect(card('Tight hip')).toBeOnTheScreen();
  });
});

describe('Edit on a hold', () => {
  it('saves the new text and when it ends', async () => {
    const server = await start();
    await press('Edit: No increases for now.');

    expect(screen.getByRole('header', { name: 'Edit hold' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Ends when').props.value).toBe('he says so');
    await type('What', 'No increases until the trip is over.');
    await type('Ends when', 'After 20 Oct.');
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Edit hold' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        Object.assign(d.holds![0], { text: 'No increases until the trip is over.', endsWhen: 'After 20 Oct.' });
      }),
    );
    expect(screen.getByRole('header', { name: 'No increases until the trip is over.' })).toBeOnTheScreen();
    expect(screen.getByText('Ends when After 20 Oct.')).toBeOnTheScreen();
  });
});

describe('Allow it again', () => {
  it('asks first, and Cancel sends nothing', async () => {
    const server = await start();
    await press('Allow it again: Conventional Deadlift');

    expect(screen.getByRole('header', { name: 'Allow it again?' })).toBeOnTheScreen();
    expect(screen.getByText('The coach may plan Conventional Deadlift again, from the next plan on.')).toBeOnTheScreen();
    await press('Cancel');

    expect(screen.queryByRole('header', { name: 'Allow it again?' })).toBeNull();
    expect(server.state.puts).toHaveLength(0);
    expect(screen.getByRole('header', { name: 'Conventional Deadlift' })).toBeOnTheScreen();
  });

  it('removes just that movement when confirmed', async () => {
    const server = await start();
    await press('Allow it again: Conventional Deadlift');
    await press('Allow it');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Conventional Deadlift' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        d.excludedMovements = [d.excludedMovements![1]];
      }),
    );
    expect(screen.getByRole('header', { name: 'Sled Leg Press' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Goblet Squat' })).toBeOnTheScreen();
  });
});

describe('time away', () => {
  it('Add time away: days from today and a note', async () => {
    const server = await start();
    await press('Add time away');

    expect(screen.getByRole('header', { name: 'Time away' })).toBeOnTheScreen();
    // A week from today to begin with.
    expect(screen.getByLabelText('Days away 7 days')).toBeOnTheScreen();
    expect(screen.getByText('Away until 18 Oct')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'More Days away' }));
    await fireEvent.press(screen.getByRole('button', { name: 'More Days away' }));
    expect(screen.getByText('Away until 20 Oct')).toBeOnTheScreen();
    await type('Note (optional)', 'Work trip');
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Time away' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        d.availability = { awayUntil: '2026-10-20', note: 'Work trip' };
      }),
    );
    expect(screen.getByText('Away until 20 Oct')).toBeOnTheScreen();
    expect(screen.getByText('Work trip')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Add time away' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Change' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeOnTheScreen();
  });

  it('stops at 1 and 60 days', async () => {
    const doc = stored();
    doc.availability = { awayUntil: '2026-12-09' };
    await start(profileServer(doc));
    await press('Change');
    // 9 Dec is 59 days away: one more reaches 60, and that is the most.
    expect(screen.getByLabelText('Days away 59 days')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'More Days away' }));
    expect(screen.getByLabelText('Days away 60 days')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'More Days away' })).toBeDisabled();
    expect(screen.getByText('Away until 10 Dec')).toBeOnTheScreen();
  });

  it('stops at 1 day', async () => {
    const doc = stored();
    doc.availability = { awayUntil: '2026-10-12' };
    await start(profileServer(doc));
    await press('Change');
    expect(screen.getByLabelText('Days away 1 day')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Less Days away' })).toBeDisabled();
    expect(screen.getAllByText('Away until 12 Oct')).toHaveLength(2);
  });

  it('Change: starts from the days left, and replaces the day and the note', async () => {
    const doc = stored();
    doc.availability = { awayUntil: '2026-10-18', note: 'Holiday', reachable: true };
    const server = await start(profileServer(doc));

    expect(screen.getByText('Away until 18 Oct')).toBeOnTheScreen();
    expect(screen.getByText('Holiday')).toBeOnTheScreen();
    await press('Change');
    expect(screen.getByLabelText('Days away 7 days')).toBeOnTheScreen();
    expect(screen.getByLabelText('Note (optional)').props.value).toBe('Holiday');
    // Nothing changed yet, so nothing to save.
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Less Days away' }));
    await type('Note (optional)', '');
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Time away' })).toBeNull());

    expect(server.state.puts).toHaveLength(1);
    expect(JSON.stringify(server.state.puts[0].availability)).toBe(JSON.stringify({ awayUntil: '2026-10-17', reachable: true }));
    expect(screen.getByText('Away until 17 Oct')).toBeOnTheScreen();
    expect(screen.queryByText('Holiday')).toBeNull();
  });

  it('Clear: asks first; Cancel sends nothing, Clear removes the day and the note and availability when empty', async () => {
    const doc = stored();
    doc.availability = { awayUntil: '2026-10-18', note: 'Holiday' };
    const server = await start(profileServer(doc));

    await press('Clear');
    expect(screen.getByRole('header', { name: 'Clear time away?' })).toBeOnTheScreen();
    await press('Cancel');
    expect(server.state.puts).toHaveLength(0);
    expect(screen.getByText('Away until 18 Oct')).toBeOnTheScreen();

    await press('Clear');
    await press('Clear time away');
    await waitFor(() => expect(screen.getByText('Away · not set')).toBeOnTheScreen());
    expectPut(
      server,
      expected(() => {}),
    );
    expect(server.state.puts[0]).not.toHaveProperty('availability');
    expect(screen.getByRole('button', { name: 'Add time away' })).toBeOnTheScreen();
  });

  it('Clear keeps other availability keys', async () => {
    const doc = stored();
    doc.availability = { awayUntil: '2026-10-18', reachable: true };
    const server = await start(profileServer(doc));
    await press('Clear');
    await press('Clear time away');
    await waitFor(() => expect(screen.getByText('Away · not set')).toBeOnTheScreen());
    expect(server.state.puts[0].availability).toEqual({ reachable: true });
  });

  it('treats a day already past as not set', async () => {
    const doc = stored();
    doc.availability = { awayUntil: '2026-10-01', note: 'Old' };
    await start(profileServer(doc));
    expect(screen.getByText('Away · not set')).toBeOnTheScreen();
    expect(screen.queryByText('Old')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add time away' })).toBeOnTheScreen();
  });
});

describe('the profile rows', () => {
  const rowCases: {
    row: string;
    sheet: string;
    act: () => Promise<unknown> | void;
    change: (d: Profile) => void;
    shows: string;
  }[] = [
    {
      row: 'Bodyweight',
      sheet: 'Bodyweight',
      act: () => fireEvent.press(screen.getByRole('button', { name: 'More Bodyweight' })),
      change: (d) => {
        d.body!.weightKg = 80.5;
      },
      shows: '80.5 kg',
    },
    {
      row: 'Height',
      sheet: 'Height',
      act: async () => {
        for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByRole('button', { name: 'More Height' }));
      },
      change: (d) => {
        d.body!.heightCm = 183;
      },
      shows: '183 cm',
    },
    {
      row: 'Training age',
      sheet: 'Training age',
      act: () => type('Training age', 'three years'),
      change: (d) => {
        d.body!.trainingAge = 'three years';
      },
      shows: 'Three years',
    },
    {
      row: 'Goals',
      sheet: 'Goals',
      act: () => type('Goals', '  get stronger \n\nrun a 5k\n  \n'),
      change: (d) => {
        d.goals = ['get stronger', 'run a 5k'];
      },
      shows: 'Get stronger\nRun a 5k',
    },
  ];

  it.each(rowCases)('edits $row: sends the whole document with only that field changed', async ({ row, sheet, act: change, change: apply, shows }) => {
    const server = await start();
    await press(`Edit ${row}`);
    expect(screen.getByRole('header', { name: sheet })).toBeOnTheScreen();
    // Nothing to save before a change.
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await change();
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: sheet })).toBeNull());

    expectPut(server, expected(apply));
    expect(screen.getByText(shows)).toBeOnTheScreen();
  });

  it('stops the bodyweight and height steppers at their limits', async () => {
    const doc = stored();
    doc.body = { heightCm: 100, weightKg: 250 };
    await start(profileServer(doc));

    await press('Edit Bodyweight');
    expect(screen.getByRole('button', { name: 'More Bodyweight' })).toBeDisabled();
    await press('Close');
    await press('Edit Height');
    expect(screen.getByRole('button', { name: 'Less Height' })).toBeDisabled();
  });

  it('shows Split, Days per week and Time per day, and none of them is a button', async () => {
    await start();
    for (const [label, value] of [
      ['Split', 'Push, Pull, Legs, Rest'],
      ['Days per week', '3'],
      ['Time per day', 'Weekday 60 min · Saturday 90 min'],
    ]) {
      expect(screen.getByText(label)).toBeOnTheScreen();
      expect(screen.getByText(value)).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: `Edit ${label}` })).toBeNull();
      expect(screen.queryByRole('button', { name: new RegExp(label) })).toBeNull();
    }
  });

  it('lets a missing value be filled in, and keeps the schedule read-only', async () => {
    const doc = stored();
    delete doc.body;
    const server = await start(profileServer(doc));

    expect(screen.getAllByText('Not set').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Edit Split' })).toBeNull();
    expect(screen.getByText('Push, Pull, Legs, Rest')).toBeOnTheScreen();

    await press('Edit Bodyweight');
    // Starts somewhere sensible, and may be saved as it is.
    expect(screen.getByLabelText('Bodyweight 70 kg')).toBeOnTheScreen();
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Bodyweight' })).toBeNull());
    expect(server.state.puts[0].body).toEqual({ weightKg: 70 });
    expect(screen.getByText('70 kg')).toBeOnTheScreen();
  });
});

describe('saving', () => {
  it('shows progress and cannot be sent twice or closed while it is going', async () => {
    const server = await start();
    let finish!: () => void;
    const real = server.client.putProfile;
    server.client.putProfile = (doc) => new Promise<void>((resolve) => (finish = () => resolve(real(doc))));

    await press('Edit: Tight hip');
    await type('What', 'Hip is tight after legs.');
    await save();

    const busy = await screen.findByRole('button', { name: 'Saving…' });
    expect(busy).toBeDisabled();
    await fireEvent.press(busy);
    await press('Close');
    expect(screen.getByRole('header', { name: 'Edit issue' })).toBeOnTheScreen();

    await act(async () => finish());
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Edit issue' })).toBeNull());
    expect(server.state.puts).toHaveLength(1);
    expect(screen.getByText('What Hip is tight after legs.')).toBeOnTheScreen();
  });

  it('does not let Cancel close a confirmation while it is saving, and the save still completes', async () => {
    const server = await start();
    let finish!: () => void;
    const real = server.client.putProfile;
    server.client.putProfile = (doc) => new Promise<void>((resolve) => (finish = () => resolve(real(doc))));

    await press('Allow it again: Conventional Deadlift');
    await press('Allow it');
    const busy = await screen.findByRole('button', { name: 'Saving…' });
    expect(busy).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await press('Cancel');
    await press('Close');
    expect(screen.getByRole('header', { name: 'Allow it again?' })).toBeOnTheScreen();

    await act(async () => finish());
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Allow it again?' })).toBeNull());
    expect(server.state.puts).toHaveLength(1);
    expect(server.state.puts[0].excludedMovements!.map((e) => e.patternId)).toEqual(['leg_press']);
    expect(screen.queryByRole('header', { name: 'Conventional Deadlift' })).toBeNull();
  });

  it('fails at once when React Query thinks the phone is offline, instead of waiting to be sent', async () => {
    const server = await start();
    // What the real client throws when fetch cannot reach the server.
    const offline = () => Promise.reject(new ApiError(0, 'offline', 'Network request failed'));
    server.client.profile = offline;
    server.client.putProfile = offline;

    onlineManager.setOnline(false);
    try {
      await press('Edit Height');
      await fireEvent.press(screen.getByRole('button', { name: 'More Height' }));
      await save();

      expect(await screen.findByText('Couldn’t save')).toBeOnTheScreen();
      expect(screen.getByText('Can’t reach the server, so nothing was saved.')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Saving…' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
      expect(screen.getByRole('header', { name: 'Height' })).toBeOnTheScreen();
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('keeps the sheet open, with what was typed, and says why when the server refuses', async () => {
    const server = await start();
    server.state.failWith = new ApiError(422, 'too_big', 'That would make a day’s planning request too big.');

    await press('Edit: Sore shoulder');
    await type('What', 'A much longer description.');
    await type('Clears when', 'Whenever.');
    await save();

    expect(await screen.findByText('Couldn’t save')).toBeOnTheScreen();
    expect(screen.getByText('That would make a day’s planning request too big.')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Edit issue' })).toBeOnTheScreen();
    expect(screen.getByLabelText('What').props.value).toBe('A much longer description.');
    expect(screen.getByLabelText('Clears when').props.value).toBe('Whenever.');
    // The button is back, no longer busy in what the phone's accessibility tree says.
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState).toEqual({ disabled: false });
    // The page behind is unchanged.
    expect(server.state.puts).toHaveLength(0);
    expect(within(card('Sore shoulder')).getByText('What Shoulder aches on Machine Chest Press.')).toBeOnTheScreen();

    // Trying again once the server will take it saves what is in the sheet.
    server.state.failWith = null;
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Edit issue' })).toBeNull());
    expect(server.state.puts[0].openIssues![0]).toMatchObject({ text: 'A much longer description.', clearsWhen: 'Whenever.' });
  });

  it.each([
    [400, 'Unknown key "mood".'],
    [413, 'A line is longer than 2000 characters.'],
  ])('shows the server’s words for a %i', async (status, message) => {
    const server = await start();
    server.state.failWith = new ApiError(status, 'refused', message);
    await press('Edit Height');
    await fireEvent.press(screen.getByRole('button', { name: 'More Height' }));
    await save();
    expect(await screen.findByText('Couldn’t save')).toBeOnTheScreen();
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Height' })).toBeOnTheScreen();
  });

  it('says so when there is no connection, and a confirmation sheet stays open too', async () => {
    const server = await start();
    server.state.failWith = new ApiError(0, 'offline', 'Network request failed');
    await press('Allow it again: Sled Leg Press');
    await press('Allow it');

    expect(await screen.findByText('Couldn’t save')).toBeOnTheScreen();
    expect(screen.getByText('Can’t reach the server, so nothing was saved.')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Allow it again?' })).toBeOnTheScreen();
    // Nothing is queued: once the server is back, a second try goes through.
    server.state.failWith = null;
    await press('Allow it');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Allow it again?' })).toBeNull());
    expect(server.state.puts).toHaveLength(1);
    expect(screen.queryByRole('header', { name: 'Sled Leg Press' })).toBeNull();
  });

  it('applies the edit to the profile as the server has it now, not as the phone last read it', async () => {
    const server = await start();
    await press('Edit Height');
    await fireEvent.press(screen.getByRole('button', { name: 'More Height' }));
    // Meanwhile something else changes the weight on the server.
    server.state.doc = { ...server.state.doc, body: { ...server.state.doc.body, weightKg: 77 } };
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Height' })).toBeNull());
    expect(server.state.puts[0].body).toEqual({ heightCm: 181, weightKg: 77, trainingAge: 'two years', bodyFat: { pct: 18 } });
  });

  it('says so when what was being edited is gone from the server’s copy', async () => {
    const server = await start();
    await press('Edit: Tight hip');
    await type('What', 'Hip is fine.');
    server.state.doc = { ...server.state.doc, openIssues: server.state.doc.openIssues!.slice(0, 1) };
    await save();

    expect(await screen.findByText('Couldn’t save')).toBeOnTheScreen();
    expect(screen.getByText('That issue is no longer in your profile.')).toBeOnTheScreen();
    expect(server.state.puts).toHaveLength(0);
  });

  it('reads both the stored profile and the view again after a save', async () => {
    const server = await start();
    const [reads, views] = [server.state.reads, server.state.viewReads];
    await press('Edit Height');
    await fireEvent.press(screen.getByRole('button', { name: 'More Height' }));
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Height' })).toBeNull());
    // The save itself reads the stored profile once; the page then reads it and the view again.
    expect(server.state.reads).toBeGreaterThanOrEqual(reads + 2);
    expect(server.state.viewReads).toBeGreaterThan(views);
  });
});
