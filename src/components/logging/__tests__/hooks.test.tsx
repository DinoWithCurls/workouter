import { AppState, Keyboard, type TextInput } from 'react-native';

import type { ImplementId } from '@/data';
import type { LoggedSet, PlanExercise } from '@/schema';
import { resolveEquipment } from '@/store/logging';
import { act, advance, renderHook } from '@/test/render';

import { useNoteDraft, useRestClock, useSetEntry, useTyping } from '../hooks';

jest.mock('@/store/store', () => ({
  useStoreActions: () => ({ logSet: jest.fn(), updateSet: jest.fn(), removeSet: jest.fn() }),
}));

const exercise: PlanExercise = {
  patternId: 'lateral_raise',
  targetSets: 3,
  targetReps: '12-15',
  targetWeightKg: 5,
  restSeconds: 90,
  notes: '',
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** The app changes state: what a phone being locked or backgrounded tells its listeners. */
const appState = (state: string) =>
  act(async () => {
    const heard = (AppState.addEventListener as jest.Mock).mock.calls.filter(([type]) => type === 'change');
    expect(heard).toHaveLength(1);
    heard[0][1](state);
  });

describe('useNoteDraft', () => {
  const setup = async (saved = '') => {
    (AppState.addEventListener as jest.Mock).mockClear();
    const save = jest.fn();
    const hook = await renderHook(() => useNoteDraft(saved, save));
    const type = (text: string) => act(async () => hook.result.current.setNote(text));
    return { ...hook, save, type };
  };

  it('saves once, 400 ms after the last keystroke', async () => {
    const { save, type, result } = await setup();
    await type('a');
    await advance(200);
    await type('ab');
    await advance(399);
    expect(save).not.toHaveBeenCalled();
    await advance(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('ab');
    await advance(2_000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.note).toBe('ab');
  });

  it('saves what was typed when the screen is left before the pause is over', async () => {
    const { save, type, unmount } = await setup();
    await type('abc');
    await advance(300);
    expect(save).not.toHaveBeenCalled();
    await unmount();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('abc');
    await advance(2_000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('saves at once when the app goes to the background, and not when it comes back', async () => {
    const { save, type } = await setup();
    await type('abc');
    await appState('active');
    expect(save).not.toHaveBeenCalled();
    await appState('background');
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('abc');
  });

  it('saves nothing when the note is as it was saved', async () => {
    const { save, unmount } = await setup('grip slipped');
    await appState('background');
    await advance(1_000);
    expect(save).not.toHaveBeenCalled();
    await unmount();
    expect(save).not.toHaveBeenCalled();
  });

  it('stops listening to the app when the screen is left', async () => {
    const remove = jest.fn();
    (AppState.addEventListener as jest.Mock).mockClear();
    (AppState.addEventListener as jest.Mock).mockReturnValueOnce({ remove });
    const { unmount } = await renderHook(() => useNoteDraft('', jest.fn()));
    expect(remove).not.toHaveBeenCalled();
    await unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe('useRestClock', () => {
  it('reads nothing while no set has started a rest, however long it runs', async () => {
    const { result } = await renderHook(() => useRestClock(undefined, exercise));
    expect(result.current).toBeNull();
    await advance(5_000);
    expect(result.current).toBeNull();
  });

  it('counts the rest up each second from the set', async () => {
    const startedAt = Date.now();
    const { result } = await renderHook(() => useRestClock(startedAt, exercise));
    expect(result.current).toMatchObject({ text: '0:00 of 1:30', done: false });
    await advance(3_000);
    expect(result.current).toMatchObject({ text: '0:03 of 1:30', done: false });
    await advance(87_000);
    expect(result.current).toMatchObject({ text: 'done · 1:30', done: true });
  });

  it('starts counting when the first set starts a rest', async () => {
    const { result, rerender } = await renderHook(({ at }: { at?: number }) => useRestClock(at, exercise), {
      initialProps: {},
    });
    await rerender({ at: Date.now() });
    await advance(3_000);
    expect(result.current).toMatchObject({ text: '0:03 of 1:30' });
  });

  it('leaves no timer running once the screen is left', async () => {
    const startedAt = Date.now();
    const { unmount } = await renderHook(() => useRestClock(startedAt, exercise));
    // Past the renderer's own short timers, the clock's interval is the one left.
    await advance(250);
    expect(jest.getTimerCount()).toBe(1);
    await unmount();
    await advance(250);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('useTyping', () => {
  const setup = async () => {
    const listeners: Record<string, () => void> = {};
    const removes: Record<string, jest.Mock> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, fn: () => void) => {
      listeners[name] = fn;
      removes[name] = jest.fn();
      return { remove: removes[name] };
    }) as unknown as typeof Keyboard.addListener);
    const hook = await renderHook(() => useTyping());
    return { ...hook, listeners, removes };
  };

  it('is typing while the keyboard is up, and lets go of the note field when it goes', async () => {
    const { result, listeners } = await setup();
    expect(result.current.typing).toBe(false);

    await act(async () => listeners.keyboardDidShow());
    expect(result.current.typing).toBe(true);

    // The field may not be drawn: letting go of nothing is not an error.
    await act(async () => listeners.keyboardDidHide());
    expect(result.current.typing).toBe(false);

    const blur = jest.fn();
    result.current.noteField.current = { blur } as unknown as TextInput;
    await act(async () => listeners.keyboardDidShow());
    expect(blur).not.toHaveBeenCalled();
    await act(async () => listeners.keyboardDidHide());
    expect(result.current.typing).toBe(false);
    expect(blur).toHaveBeenCalledTimes(1);
  });

  it('stops listening to the keyboard when the screen is left', async () => {
    const { unmount, removes } = await setup();
    expect(Object.keys(removes).sort()).toEqual(['keyboardDidHide', 'keyboardDidShow']);
    await unmount();
    expect(removes.keyboardDidShow).toHaveBeenCalledTimes(1);
    expect(removes.keyboardDidHide).toHaveBeenCalledTimes(1);
  });
});

describe('useSetEntry', () => {
  const sets: LoggedSet[] = [
    { weightKg: 5, reps: 15 },
    { weightKg: 7.5, reps: 12 },
  ];

  const setup = async (implement?: ImplementId) => {
    const patch = jest.fn();
    const hook = await renderHook(
      ({ using }: { using?: ImplementId }) =>
        useSetEntry({
          dayNumber: 1,
          ref: 0,
          exercise,
          sets,
          equipment: resolveEquipment(exercise, { implement: using }, false),
          patch,
        }),
      { initialProps: { using: implement } },
    );
    return { ...hook, patch };
  };

  it('loads a logged set into the wheels when it is picked, and goes back to the next set when picked again', async () => {
    const { result } = await setup();
    expect(result.current.working).toEqual({ weightKg: 7.5, reps: 12 });
    expect(result.current.editIndex).toBeNull();

    await act(async () => result.current.onPick(0));
    expect(result.current.editIndex).toBe(0);
    expect(result.current.working).toEqual({ weightKg: 5, reps: 15 });

    await act(async () => result.current.onPick(1));
    expect(result.current.editIndex).toBe(1);
    expect(result.current.working).toEqual({ weightKg: 7.5, reps: 12 });

    await act(async () => result.current.onPick(1));
    expect(result.current.editIndex).toBeNull();
    expect(result.current.working).toEqual({ weightKg: 7.5, reps: 12 });
  });

  it('after a correction, the wheels follow the set as corrected', async () => {
    const { result } = await setup();
    await act(async () => result.current.onPick(1));
    await act(async () => result.current.setWorking({ weightKg: 10, reps: 10 }));
    await act(async () => result.current.onLog());
    expect(result.current.editIndex).toBeNull();
    expect(result.current.working).toEqual({ weightKg: 10, reps: 10 });
  });

  it('stores no change when the planned implement is picked again after a switch', async () => {
    const { result, patch, rerender } = await setup('pin_stack');
    await act(async () => result.current.onPickImplement('dumbbell'));
    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch.mock.calls[0][0]).toStrictEqual({ implement: undefined });

    await rerender({ using: 'dumbbell' });
    await act(async () => result.current.onPickImplement('plate_loaded'));
    expect(patch).toHaveBeenCalledTimes(2);
    expect(patch.mock.calls[1][0]).toStrictEqual({ implement: 'plate_loaded' });
  });

  it('changes nothing when the implement already in use is picked', async () => {
    const { result, patch } = await setup();
    const before = result.current.working;
    await act(async () => result.current.onPickImplement('dumbbell'));
    expect(patch).not.toHaveBeenCalled();
    expect(result.current.working).toBe(before);
  });
});
