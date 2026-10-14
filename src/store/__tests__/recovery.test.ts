import { emptyWeekDraft, exerciseKey, setsLogged } from '../log';
import { crashDetails, recoveryTitle, savedSentence } from '../recovery';

describe('what broke', () => {
  it('names the day for the screens that are a day', () => {
    expect(recoveryTitle({ name: 'Logging', params: { day: 2, exerciseIndex: 1 } })).toBe('Something broke showing Day 2');
    expect(recoveryTitle({ name: 'Planning', params: { week: 9, day: 3 } })).toBe('Something broke showing Day 3');
    expect(recoveryTitle({ name: 'Review', params: { week: 9, day: 4 } })).toBe('Something broke showing Day 4');
    expect(recoveryTitle({ name: 'OffPlan', params: { day: 5 } })).toBe('Something broke showing Day 5');
  });

  it('names the week for a past week, and the screen for the rest', () => {
    expect(recoveryTitle({ name: 'HistoryWeek', params: { week: 7 } })).toBe('Something broke showing Week 7');
    expect(recoveryTitle({ name: 'PasteAPlan' })).toBe('Something broke showing Paste a plan');
    expect(recoveryTitle({ name: 'FirstRun' })).toBe('Something broke showing First-time setup');
  });

  it('names the tab on show for Tabs, and Settings when You is on it', () => {
    const tabs = (index: number, you?: { index: number; routes: { name: string }[] }) => ({
      name: 'Tabs',
      state: { index, routes: [{ name: 'Week' }, { name: 'History' }, { name: 'You', ...(you ? { state: you } : {}) }] },
    });
    expect(recoveryTitle(tabs(0))).toBe('Something broke showing Week');
    expect(recoveryTitle(tabs(1))).toBe('Something broke showing History');
    expect(recoveryTitle(tabs(2))).toBe('Something broke showing You');
    expect(recoveryTitle(tabs(2, { index: 1, routes: [{ name: 'YouHome' }, { name: 'Settings' }] }))).toBe('Something broke showing Settings');
    expect(recoveryTitle(tabs(2, { index: 0, routes: [{ name: 'YouHome' }, { name: 'Settings' }] }))).toBe('Something broke showing You');
    // Before any tab has been changed the navigator has no state: the first tab.
    expect(recoveryTitle({ name: 'Tabs' })).toBe('Something broke showing Week');
    expect(recoveryTitle({ name: 'Tabs', params: { screen: 'History' } })).toBe('Something broke showing History');
  });
});

describe('what is safe', () => {
  const day = { day: 2 };

  it('counts a day’s sets, with the right number and verb', () => {
    expect(savedSentence(7, day)).toBe("Nothing you logged is lost. Day 2's 7 sets are saved on this phone and will still sync.");
    expect(savedSentence(1, day)).toBe("Nothing you logged is lost. Day 2's 1 set is saved on this phone and will still sync.");
  });

  it('counts the week’s sets for a screen that is not a day', () => {
    expect(savedSentence(23, { week: 8 })).toBe("Nothing you logged is lost. Week 8's 23 sets are saved on this phone and will still sync.");
  });

  it('says nothing is at risk when nothing is logged', () => {
    expect(savedSentence(0, day)).toBe('Nothing is logged on Day 2 yet, so nothing is at risk.');
    expect(savedSentence(0, { week: 8 })).toBe('Nothing is logged in Week 8 yet, so nothing is at risk.');
  });

  it('claims no number, and not zero, when it could not find out', () => {
    expect(savedSentence(null, day)).not.toMatch(/\d/);
    expect(savedSentence(null, { week: 8 })).not.toMatch(/\d/);
    expect(savedSentence(null, day)).not.toMatch(/Nothing/);
  });

  it('counts sets in the draft: a day’s, or the week’s, off-plan ones included', () => {
    const draft = emptyWeekDraft(8);
    draft.exercises[exerciseKey(2, 0)] = { sets: [{ weightKg: 40, reps: 10 }, { weightKg: 40, reps: 9 }], notes: '' };
    draft.exercises[exerciseKey(2, 'x1')] = { sets: [{ weightKg: 5, reps: 12 }], notes: '' };
    draft.exercises[exerciseKey(12, 0)] = { sets: [{ weightKg: 5, reps: 12 }], notes: '' };
    draft.exercises[exerciseKey(3, 0)] = { sets: [], outcome: 'skipped', notes: 'no sets' };
    expect(setsLogged(draft, 2)).toBe(3);
    expect(setsLogged(draft, 1)).toBe(0);
    expect(setsLogged(draft)).toBe(4);
  });
});

describe('the details for a bug report', () => {
  it('has the error, its stack, the component stack, the screen with its params and the version', () => {
    const error = new Error('Cannot read properties of undefined');
    error.stack = 'Error: Cannot read properties of undefined\n    at Row (week.tsx:10)';
    const text = crashDetails({
      error,
      componentStack: '\n    at Row\n    at Week',
      route: { name: 'Logging', params: { day: 2, exerciseIndex: 1 } },
      version: '1.0.0',
    });
    expect(text).toContain('workouter 1.0.0');
    expect(text).toContain('Screen: Logging {"day":2,"exerciseIndex":1}');
    expect(text).toContain('Error: Cannot read properties of undefined');
    expect(text).toContain('at Row (week.tsx:10)');
    expect(text).toContain('Component stack:\n    at Row\n    at Week');
  });

  it('survives params that cannot be written out', () => {
    const params: Record<string, unknown> = {};
    params.self = params;
    expect(crashDetails({ error: new Error('x'), componentStack: null, route: { name: 'Logging', params }, version: '1.0.0' })).toContain(
      'Screen: Logging',
    );
  });
});
