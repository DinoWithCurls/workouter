import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, Keyboard, type TextInput } from 'react-native';

import type { WheelDirection } from '@/components/ui/wheel';
import type { ImplementId } from '@/data';
import type { LoggedSet, PlanExercise } from '@/schema';
import type { ExerciseDraft } from '@/store/log';
import {
  canLog,
  measureOf,
  onNewEquipment,
  restSecondsOf,
  restState,
  startingValues,
  toSet,
  type Equipment,
  type Working,
} from '@/store/logging';
import { useStoreActions } from '@/store/store';

/** How long the note waits after the last keystroke before it is saved. */
const NOTE_SAVE_MS = 400;

/** The note being typed, saved shortly after the last keystroke and whenever the screen or the app is left. */
export function useNoteDraft(saved: string, save: (text: string) => void) {
  const [note, setNote] = useState(saved);
  const saveNote = useEffectEvent(() => {
    if (note !== saved) save(note);
  });
  useEffect(() => {
    const t = setTimeout(() => saveNote(), NOTE_SAVE_MS);
    return () => clearTimeout(t);
  }, [note]);
  // Whatever was typed is saved on the way out, however the screen is left.
  useEffect(() => () => saveNote(), []);
  // Leaving the app stops timers, so the note is saved as the app goes, not 400 ms later:
  // a phone locked mid-note and killed in the background keeps every word.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') saveNote();
    });
    return () => sub.remove();
  }, []);
  return { note, setNote };
}

/** The rest since the last set, ticking each second; null when no set has started one. */
export function useRestClock(restStartedAt: number | undefined, exercise: PlanExercise) {
  const [now, setNow] = useState(() => Date.now());
  // Until the first tick `now` may be before the set; the rest then reads 0:00.
  useEffect(() => {
    if (restStartedAt == null) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [restStartedAt]);
  return restStartedAt != null ? restState(restStartedAt, now, restSecondsOf(exercise)) : null;
}

/**
 * Whether the keyboard is up, and the note field to let go of when it goes. The panel
 * steps aside while the note is typed, so the field stays in view. When the keyboard
 * goes, the field lets go too: kept focused, Android brings the keyboard back over
 * whatever is open the next time the app comes forward.
 */
export function useTyping() {
  const [typing, setTyping] = useState(false);
  const noteField = useRef<TextInput>(null);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setTyping(false);
      noteField.current?.blur();
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return { typing, noteField };
}

/** The wheels and the set being corrected: what Log set will save, and what it does to the sets. */
export function useSetEntry({
  dayNumber,
  ref,
  exercise,
  sets,
  equipment: { implement, plannedImplement, measure },
  patch,
}: {
  dayNumber: number;
  ref: number | string;
  exercise: PlanExercise;
  sets: LoggedSet[];
  equipment: Equipment;
  patch: (p: Partial<ExerciseDraft>) => void;
}) {
  const { logSet, updateSet, removeSet } = useStoreActions();
  const [working, setWorking] = useState<Working>(() => startingValues(exercise, sets, implement, measure));
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<{ w: WheelDirection; r: WheelDirection }>({ w: null, r: null });

  /** Back to the next set: the wheels follow the last set logged. */
  const backToNext = (after = sets) => {
    setEditIndex(null);
    setDirection({ w: null, r: null });
    setWorking(startingValues(exercise, after, implement, measure));
  };

  const onLog = () => {
    if (!canLog(working, measure)) return;
    const set = toSet(working);
    if (editIndex != null) {
      updateSet(dayNumber, ref, editIndex, set);
      backToNext(sets.map((s, i) => (i === editIndex ? set : s)));
    } else {
      logSet(dayNumber, ref, set);
    }
  };

  const onPick = (i: number) => {
    if (editIndex === i) return backToNext();
    setEditIndex(i);
    setDirection({ w: null, r: null });
    setWorking({ weightKg: measure.weighted ? sets[i].weightKg : null, reps: sets[i].reps });
  };

  const onRemove = () => {
    if (editIndex == null) return;
    removeSet(dayNumber, ref, editIndex);
    backToNext(sets.filter((_, i) => i !== editIndex));
  };

  const onPickImplement = (id: ImplementId) => {
    if (id === implement) return;
    patch({ implement: id === plannedImplement ? undefined : id });
    setWorking((w) => ({
      ...w,
      weightKg: onNewEquipment(id, measureOf(exercise, id), w.weightKg, implement, {
        implement: plannedImplement,
        weightKg: exercise.targetWeightKg,
      }),
    }));
  };

  return { working, setWorking, editIndex, direction, setDirection, backToNext, onLog, onPick, onRemove, onPickImplement };
}
