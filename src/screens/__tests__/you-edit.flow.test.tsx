import AsyncStorage from '@react-native-async-storage/async-storage';

import { StyleSheet } from 'react-native';
import { onlineManager } from '@tanstack/react-query';

import { ApiError, type Client } from '@/api/client';
import type { Profile } from '@/api/schema';
import { getPattern, patternIds } from '@/data';
import { appNavigation, emptyServer, renderApp, teardownApp } from '@/test/app';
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

/** An id key: what is under it is matched against the stored profile, so the view keeps it. */
const isIdKey = (k: string) => k === 'id' || k.endsWith('Id') || k.endsWith('Ids');

/**
 * The view as the server makes it: ids inside prose become names, a string that is an
 * id stays, and so does everything under an id key. `namesInIds` is a server that
 * names ids under id keys too, so a hold's id reads as the movement's name.
 */
function viewOf(v: unknown, namesInIds = false): unknown {
  if (typeof v === 'string') {
    if (v in NAMES) return v;
    return Object.entries(NAMES).reduce((s, [id, name]) => s.split(id).join(name), v);
  }
  if (Array.isArray(v)) return v.map((x) => viewOf(x, namesInIds));
  if (v && typeof v === 'object')
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, !namesInIds && isIdKey(k) ? x : viewOf(x, namesInIds)]),
    );
  return v;
}

/** A server holding one profile: reads give the document as kept, a PUT replaces it. */
function profileServer(initial: Profile = stored(), namesInIds = false) {
  const state = { doc: initial, puts: [] as Profile[], reads: 0, viewReads: 0, failWith: null as Error | null };
  const client = {
    ...emptyServer,
    profile: async () => {
      state.reads += 1;
      return structuredClone(state.doc);
    },
    profileView: async () => {
      state.viewReads += 1;
      return { profile: viewOf(state.doc, namesInIds) as Profile, names: NAMES };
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
/** Picks a chip (a radio or a checkbox) by its label. */
const pick = (label: string) => fireEvent.press(screen.getByLabelText(label));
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

    expect(screen.getByRole('button', { name: 'Something hurts' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add a hold' })).toBeOnTheScreen();
  });

  it('draws names from the server’s view, where an id sits inside a sentence', async () => {
    await start();
    const shoulder = card('Sore shoulder');
    expect(within(shoulder).getByText('What Shoulder aches on Machine Chest Press.')).toBeOnTheScreen();
    expect(within(shoulder).getByText('Affects Machine Chest Press')).toBeOnTheScreen();
    expect(within(shoulder).getByText('The coach Hold Machine Chest Press loads.')).toBeOnTheScreen();
    expect(screen.queryByText(/seated_chest_press/)).toBeNull();
    // Exact-id references take the name from `names`, not the movement library's.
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
    expect(screen.queryByRole('button', { name: 'Something hurts' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a hold' })).toBeNull();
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

  it('opens the hold pressed, after an Edit that found no hold', async () => {
    const doc = stored();
    doc.holds!.unshift({
      id: 'hold-leg_press-2026-10-04',
      said: '2026-10-04',
      level: 'hold',
      scope: 'leg_press',
      text: 'Keep leg_press where it is.',
      endsWhen: 'the knee settles',
    });
    // The view names the movement inside the first hold's id, so its Edit finds no
    // hold in the stored profile and shows nothing.
    await start(profileServer(doc, true));
    await press('Edit: Keep Sled Leg Press where it is.');
    expect(screen.queryByRole('header', { name: 'Edit hold' })).toBeNull();

    await press('Edit: No increases for now.');
    expect(screen.getByRole('header', { name: 'Edit hold' })).toBeOnTheScreen();
    expect(screen.getByLabelText('What').props.value).toBe('No increases for now.');
    expect(screen.getByLabelText('Ends when').props.value).toBe('he says so');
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

  it('shows Split, Days per week and Time per day, each a button that opens the schedule sheet', async () => {
    await start();
    for (const [label, value] of [
      ['Split', 'Push, Pull, Legs, Rest'],
      ['Days per week', '3'],
      ['Time per day', 'Weekday 60 min · Saturday 90 min'],
    ]) {
      expect(screen.getByText(label)).toBeOnTheScreen();
      expect(screen.getByText(value)).toBeOnTheScreen();
      await press(`Edit ${label}`);
      expect(screen.getByRole('header', { name: 'Schedule' })).toBeOnTheScreen();
      await press('Close');
      expect(screen.queryByRole('header', { name: 'Schedule' })).toBeNull();
    }
  });

  it('lets a missing value be filled in, and leaves out a schedule the profile does not have', async () => {
    const doc = stored();
    delete doc.body;
    const server = await start(profileServer(doc));

    expect(screen.getAllByText('Not set').length).toBeGreaterThan(0);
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

describe('Something hurts', () => {
  const REFUSAL = 'too big to plan with: the profile adds 12000 tokens to every day’s request.';

  it('opens from the page, and cannot be sent until both where and what are picked', async () => {
    const server = await start();
    expect(screen.getByText('Away · not set')).toBeOnTheScreen();
    await press('Something hurts');

    expect(screen.getByRole('header', { name: 'Something hurts' })).toBeOnTheScreen();
    expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel)).toEqual([
      'Lower back', 'Knee', 'Shoulder', 'Elbow', 'Wrist', 'Hip', 'Neck', 'Other', 'Pain', 'Tight', 'Injury',
    ]);
    expect(screen.getByText(/The coach works out which movements it affects, how to handle it, and when it counts as cleared\. You’ll see all of that here\./)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tell the coach' })).toBeDisabled();
    await pick('Knee');
    expect(screen.getByRole('button', { name: 'Tell the coach' })).toBeDisabled();
    await pick('Pain');
    expect(screen.getByRole('button', { name: 'Tell the coach' })).toBeEnabled();
    // A pick can be changed, and only one of each is picked.
    await pick('Hip');
    expect(screen.getByRole('radio', { name: 'Hip' }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByRole('radio', { name: 'Knee' }).props.accessibilityState.checked).toBe(false);
    await press('Close');
    expect(server.state.puts).toHaveLength(0);
  });

  it('says nothing about a failed save before one has failed', async () => {
    await start();
    await press('Something hurts');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Couldn’t save')).toBeNull();
  });

  it('adds the issue with the day, the week and fromWeek, and the card says the coach works it out at the next plan', async () => {
    const server = await start();
    await press('Something hurts');
    await pick('Knee');
    await pick('Pain');
    await type('Note (optional)', 'Sharp on the stairs.');
    await press('Tell the coach');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Something hurts' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        d.openIssues!.push({
          id: 'knee-pain-2026-10-11',
          reported: '2026-10-11',
          week: 1,
          fromWeek: 1,
          text: 'Knee, pain. Sharp on the stairs.',
        });
      }),
    );
    const added = card('Knee pain');
    expect(within(added).getByText('What Knee, pain. Sharp on the stairs.')).toBeOnTheScreen();
    expect(within(added).getByText('Affects worked out at the next plan')).toBeOnTheScreen();
    expect(within(added).getByText('11 Oct · week 1')).toBeOnTheScreen();
    // A card whose movements are known keeps saying them.
    expect(within(card('Sore shoulder')).getByText('Affects Machine Chest Press')).toBeOnTheScreen();
  });

  it('adds with no note, and dates the issue to the newest planned week', async () => {
    const server = profileServer();
    server.client.weeks = async () => ({
      weeks: [
        { week: 6, planDays: 4, phase: 'build', trainedDays: 4, sets: 80 },
        { week: 7, planDays: 4, phase: 'build', trainedDays: 1, sets: 20 },
        { week: 8, planDays: 0, phase: 'build', trainedDays: 0, sets: 0 },
      ],
    });
    // Week 7 is now the server's week, which the app reads; nothing in it is ready.
    server.client.week = async () => ({ week: 7, phase: 'build', days: [] });
    await start(server);
    await press('Something hurts');
    await pick('Lower back');
    await pick('Tight');
    await press('Tell the coach');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Something hurts' })).toBeNull());

    expect(server.state.puts).toHaveLength(1);
    expect(JSON.stringify(server.state.puts[0].openIssues!.at(-1))).toBe(
      JSON.stringify({ id: 'lower-back-tight-2026-10-11', reported: '2026-10-11', week: 7, fromWeek: 7, text: 'Lower back, tight.' }),
    );
  });

  it('keeps the sheet open with what was picked, and says why, when the server refuses', async () => {
    const server = await start();
    server.state.failWith = new ApiError(422, 'too_big', REFUSAL);
    await press('Something hurts');
    await pick('Wrist');
    await pick('Injury');
    await type('Note (optional)', 'Fell on it.');
    await press('Tell the coach');

    expect(await screen.findByText('Couldn’t save')).toBeOnTheScreen();
    expect(screen.getByText(REFUSAL)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Something hurts' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Wrist' }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Note (optional)').props.value).toBe('Fell on it.');
    expect(screen.getByRole('button', { name: 'Tell the coach' })).toBeEnabled();
    expect(server.state.puts).toHaveLength(0);

    server.state.failWith = null;
    await press('Tell the coach');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Something hurts' })).toBeNull());
    expect(server.state.puts[0].openIssues!.at(-1)!.text).toBe('Wrist, injury. Fell on it.');
  });

  it('gives a second issue of the same kind the same day its own id', async () => {
    const server = await start();
    for (let i = 0; i < 2; i++) {
      await press('Something hurts');
      await pick('Neck');
      await pick('Tight');
      await press('Tell the coach');
      await waitFor(() => expect(screen.queryByRole('header', { name: 'Something hurts' })).toBeNull());
    }
    expect(server.state.puts.map((d) => d.openIssues!.at(-1)!.id)).toEqual(['neck-tight-2026-10-11', 'neck-tight-2026-10-11-2']);
  });
});

describe('Add a hold', () => {
  const LEG_PRESS = getPattern('leg_press')!.name;
  const DEADLIFT = getPattern('deadlift')!.name;

  it('opens from the page; Everything is how it starts, and it needs the words first', async () => {
    const server = await start();
    await press('Add a hold');

    expect(screen.getByRole('header', { name: 'Add a hold' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Everything' }).props.accessibilityState.checked).toBe(true);
    // Everything cannot be blocked.
    expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel)).toEqual([
      'Everything', 'Some movements', 'Keep loads where they are', 'One rung lighter',
    ]);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add the hold' })).toBeDisabled();
    await type('In your words', '   ');
    expect(screen.getByRole('button', { name: 'Add the hold' })).toBeDisabled();
    await type('In your words', 'Nothing heavier than last week.');
    expect(screen.getByRole('button', { name: 'Add the hold' })).toBeEnabled();
    await press('Close');
    expect(server.state.puts).toHaveLength(0);
  });

  it('adds a hold on everything, with how strict, in his words and when it ends', async () => {
    const server = await start();
    await press('Add a hold');
    await pick('One rung lighter');
    await type('In your words', 'Go lighter while the knee settles.');
    await type('Ends when (optional)', 'The knee stops clicking.');
    await press('Add the hold');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Add a hold' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        d.holds!.push({
          id: 'hold-all-2026-10-11',
          said: '2026-10-11',
          week: 1,
          scope: 'everything',
          level: 'light',
          text: 'Go lighter while the knee settles.',
          endsWhen: 'The knee stops clicking.',
        });
      }),
    );
    const added = card('Go lighter while the knee settles.');
    expect(within(added).getByText('Affects everything')).toBeOnTheScreen();
    expect(within(added).getByText('The coach Keeps them, one rung lighter')).toBeOnTheScreen();
  });

  it('with Some movements needs one ticked, groups them by muscle, and saves them in the library’s order', async () => {
    const server = await start();
    await press('Add a hold');
    await pick('Some movements');
    await type('In your words', 'Leave these alone.');
    expect(screen.getByRole('button', { name: 'Add the hold' })).toBeDisabled();

    // Muscles head the groups, and block is now offered.
    expect(screen.getByText('Legs')).toBeOnTheScreen();
    expect(screen.getByText('Chest')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Don’t plan them' })).toBeOnTheScreen();
    await pick(DEADLIFT);
    await pick(LEG_PRESS);
    expect(screen.getByRole('checkbox', { name: LEG_PRESS }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByRole('button', { name: 'Add the hold' })).toBeEnabled();
    // Ticking again unticks.
    await pick(DEADLIFT);
    await pick(DEADLIFT);
    await pick('Don’t plan them');
    await press('Add the hold');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Add a hold' })).toBeNull());

    const order = ['deadlift', 'leg_press'].sort((a, b) => patternIds().indexOf(a) - patternIds().indexOf(b));
    expect(server.state.puts).toHaveLength(1);
    expect(JSON.stringify(server.state.puts[0].holds!.at(-1))).toBe(
      JSON.stringify({
        id: `hold-${order[0]}-2026-10-11`,
        said: '2026-10-11',
        week: 1,
        scope: 'patterns',
        level: 'block',
        text: 'Leave these alone.',
        movements: order,
      }),
    );
    expect(within(card('Leave these alone.')).getByText('The coach Doesn’t plan them')).toBeOnTheScreen();
    expect(within(card('Leave these alone.')).getByText(`Affects ${order.map((id) => NAMES[id]).join(', ')}`)).toBeOnTheScreen();
  });

  it('goes back to a level Everything allows when it is switched back from Some movements', async () => {
    const server = await start();
    await press('Add a hold');
    await pick('Some movements');
    await pick('Don’t plan them');
    await pick(DEADLIFT);
    await pick('Everything');
    expect(screen.queryByRole('radio', { name: 'Don’t plan them' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Keep loads where they are' }).props.accessibilityState.checked).toBe(true);
    await type('In your words', 'No increases.');
    await press('Add the hold');
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Add a hold' })).toBeNull());
    expect(JSON.stringify(server.state.puts[0].holds!.at(-1))).toBe(
      JSON.stringify({ id: 'hold-all-2026-10-11', said: '2026-10-11', week: 1, scope: 'everything', level: 'hold', text: 'No increases.' }),
    );
  });

  it('keeps the sheet open with what was typed, and says why, when the server refuses', async () => {
    const server = await start();
    const reason = 'too big to plan with: the profile adds 12000 tokens to every day’s request.';
    server.state.failWith = new ApiError(422, 'too_big', reason);
    await press('Add a hold');
    await type('In your words', 'Easy for now.');
    await press('Add the hold');

    expect(await screen.findByText('Couldn’t save')).toBeOnTheScreen();
    expect(screen.getByText(reason)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Add a hold' })).toBeOnTheScreen();
    expect(screen.getByLabelText('In your words').props.value).toBe('Easy for now.');
    expect(server.state.puts).toHaveLength(0);
    expect(screen.queryByRole('header', { name: 'Easy for now.' })).toBeNull();
  });
});

describe('the schedule sheet', () => {
  const sent = (server: { state: { puts: Profile[] } }) => server.state.puts[0].schedule;
  const days = (n: number) => `${n} days`;

  it('starts from the stored schedule: its days, its weekday time, and a longer last day if it has one', async () => {
    await start();
    await press('Edit Days per week');
    expect(screen.getByRole('header', { name: 'Schedule' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: days(3) }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByText('Push, Pull, Legs')).toBeOnTheScreen();
    expect(screen.getByLabelText('Time per day 60 min')).toBeOnTheScreen();
    expect(screen.getByText('5 exercises a day, 7 on the last day')).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'One longer day' }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByText('Last day 90 min')).toBeOnTheScreen();
    expect(screen.getByLabelText('Last day 90 min')).toBeOnTheScreen();
  });

  it('marks only the stored day count as picked', async () => {
    await start();
    await press('Edit Days per week');
    const picked = screen.getAllByRole('radio').filter((r) => r.props.accessibilityState.checked);
    expect(picked.map((r) => r.props.accessibilityLabel)).toEqual([days(3)]);
  });

  /** Weekday 60, last day 120, six days: the real profile's shape. */
  const longLast = (): Profile => {
    const doc = stored();
    doc.schedule = {
      split: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'rest'],
      daysPerWeek: 6,
      sessionBudget: {
        weekday: { minutes: 60, exercises: 5, sets: 3 },
        saturday: { minutes: 120, exercises: 8, sets: 3 },
      },
    };
    return doc;
  };

  it('opens on a 120 minute last day with Save disabled, and shows it as it is', async () => {
    const server = await start(profileServer(longLast()));
    await press('Edit Days per week');
    expect(screen.getByRole('radio', { name: days(6) }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Time per day 60 min')).toBeOnTheScreen();
    expect(screen.getByLabelText('Last day 120 min')).toBeOnTheScreen();
    expect(screen.getByText('Last day 120 min')).toBeOnTheScreen();
    expect(screen.getByText('5 exercises a day, 8 on the last day')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await press('Close');
    expect(server.state.puts).toHaveLength(0);
  });

  it('keeps the last day at 120 minutes and 8 exercises when only the days change', async () => {
    const server = await start(profileServer(longLast()));
    await press('Edit Days per week');
    await pick(days(5));
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Schedule' })).toBeNull());

    expect(sent(server)).toEqual({
      split: ['push', 'pull', 'legs', 'push', 'pull', 'rest', 'rest'],
      daysPerWeek: 5,
      sessionBudget: {
        weekday: { minutes: 60, exercises: 5, sets: 3 },
        saturday: { minutes: 120, exercises: 8, sets: 3 },
      },
    });
  });

  it('steps the last day on its own, and pushes it past the weekday time when that catches up', async () => {
    const server = await start(profileServer(longLast()));
    await press('Edit Days per week');
    await fireEvent.press(screen.getByRole('button', { name: 'More Last day' }));
    expect(screen.getByLabelText('Last day 135 min')).toBeOnTheScreen();
    // Weekday 60 → 135 → 150: the last day stays above it.
    for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByRole('button', { name: 'More Time per day' }));
    expect(screen.getByLabelText('Time per day 135 min')).toBeOnTheScreen();
    expect(screen.getByLabelText('Last day 150 min')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Less Last day' })).toBeDisabled();
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Schedule' })).toBeNull());
    expect(sent(server)!.sessionBudget).toEqual({
      weekday: { minutes: 135, exercises: 9, sets: 3 },
      saturday: { minutes: 150, exercises: 9, sets: 3 },
    });
  });

  it('all three rows open the same sheet', async () => {
    await start();
    for (const row of ['Edit Split', 'Edit Time per day', 'Edit Days per week']) {
      await press(row);
      expect(screen.getByRole('header', { name: 'Schedule' })).toBeOnTheScreen();
      await press('Close');
    }
  });

  it('changes days, time and the long day together, shows the split and the exercises, and sends one whole document', async () => {
    const server = await start();
    await press('Edit Days per week');
    await pick(days(5));
    expect(screen.getByText('Push, Pull, Legs, Push, Pull')).toBeOnTheScreen();
    // 60 → 120 minutes in steps of 15.
    for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByRole('button', { name: 'More Time per day' }));
    expect(screen.getByLabelText('Time per day 120 min')).toBeOnTheScreen();
    // The last day was 90; the weekday passed it, so it moved to 135.
    expect(screen.getByLabelText('Last day 135 min')).toBeOnTheScreen();
    expect(screen.getByText('8 exercises a day, 9 on the last day')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('switch', { name: 'One longer day' }));
    expect(screen.getByText('Same every day')).toBeOnTheScreen();
    expect(screen.getByText('8 exercises a day')).toBeOnTheScreen();
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Schedule' })).toBeNull());

    expectPut(
      server,
      expected((d) => {
        d.schedule = {
          split: ['push', 'pull', 'legs', 'push', 'pull', 'rest', 'rest'],
          daysPerWeek: 5,
          sessionBudget: {
            weekday: { minutes: 120, warmup: 10, exercises: 8, sets: 3 },
            saturday: { minutes: 120, exercises: 8, sets: 3 },
          },
          preferredTime: 'evening',
        };
      }),
    );
    expect(screen.getByText('5')).toBeOnTheScreen();
    expect(screen.getByText('Push, Pull, Legs, Push, Pull, Rest, Rest')).toBeOnTheScreen();
    expect(screen.getByText('Weekday 120 min · Saturday 120 min')).toBeOnTheScreen();
  });

  it('turning the longer day on starts the last day 30 minutes longer', async () => {
    const doc = stored();
    doc.schedule!.sessionBudget = { weekday: { minutes: 60 }, saturday: { minutes: 60 } };
    const server = await start(profileServer(doc));
    await press('Edit Time per day');
    expect(screen.getByRole('switch', { name: 'One longer day' }).props.accessibilityState.checked).toBe(false);
    await fireEvent.press(screen.getByRole('switch', { name: 'One longer day' }));
    expect(screen.getByText('Last day 90 min')).toBeOnTheScreen();
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Schedule' })).toBeNull());

    expect(sent(server)!.sessionBudget).toEqual({
      weekday: { minutes: 60, exercises: 5, sets: 3 },
      saturday: { minutes: 90, exercises: 7, sets: 3 },
    });
  });

  it('offers 3 to 6 days and 30 to 150 minutes, and no more', async () => {
    const doc = stored();
    doc.schedule!.sessionBudget = { weekday: { minutes: 30 } };
    await start(profileServer(doc));
    await press('Edit Days per week');
    expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel)).toEqual([days(3), days(4), days(5), days(6)]);
    expect(screen.getByRole('button', { name: 'Less Time per day' })).toBeDisabled();
    expect(screen.getByText('4 exercises a day')).toBeOnTheScreen();
    for (let i = 0; i < 8; i++) await fireEvent.press(screen.getByRole('button', { name: 'More Time per day' }));
    expect(screen.getByLabelText('Time per day 150 min')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'More Time per day' })).toBeDisabled();
    expect(screen.getByText('9 exercises a day')).toBeOnTheScreen();
  });

  it('cannot be saved while it would change nothing', async () => {
    const doc = stored();
    doc.schedule = {
      split: ['push', 'pull', 'legs', 'rest', 'rest', 'rest', 'rest'],
      daysPerWeek: 3,
      sessionBudget: { weekday: { minutes: 60, exercises: 5, sets: 3 }, saturday: { minutes: 60, exercises: 5, sets: 3 } },
    };
    const server = await start(profileServer(doc));
    await press('Edit Days per week');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await pick(days(4));
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    await pick(days(3));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await press('Close');
    expect(server.state.puts).toHaveLength(0);
  });

  it('keeps the sheet open with the choices, and says why, when the server finds the plan too big', async () => {
    const server = await start();
    const reason = 'too big to plan with: 6 days of 9 exercises is more than a request can hold.';
    server.state.failWith = new ApiError(422, 'too_big', reason);
    await press('Edit Days per week');
    await pick(days(6));
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByRole('button', { name: 'More Time per day' }));
    await save();

    expect(await screen.findByText('Couldn’t save')).toBeOnTheScreen();
    expect(screen.getByText(reason)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Schedule' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: days(6) }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Time per day 150 min')).toBeOnTheScreen();
    expect(server.state.puts).toHaveLength(0);
    // The page behind still says what it did.
    expect(screen.getByText('Weekday 60 min · Saturday 90 min')).toBeOnTheScreen();

    server.state.failWith = null;
    await save();
    await waitFor(() => expect(screen.queryByRole('header', { name: 'Schedule' })).toBeNull());
    expect(sent(server)!.daysPerWeek).toBe(6);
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
