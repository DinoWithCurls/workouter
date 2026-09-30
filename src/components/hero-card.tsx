import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import React, { memo, useCallback, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';

import { CuesPanel } from '@/components/hero/cues-panel';
import { ExerciseHeader } from '@/components/hero/exercise-header';
import { popIn } from '@/components/hero/pop-in';
import { Receipt } from '@/components/hero/receipt';
import { RepsRow } from '@/components/hero/reps-row';
import { TEXT_ROW_SLOP } from '@/components/ui/hit-slop';
import { Pill } from '@/components/ui/pill';
import { RackPanel } from '@/components/ui/rack';
import { RungLadder } from '@/components/ui/rung-ladder';
import {
  defaultImplementFor,
  defaultRomVariantFor,
  getImplement,
  getPattern,
  implementsFor,
  isLoaded,
  romVariantsFor,
} from '@/data';
import { useColourway } from '@/theme/colourway';
import { paletteColor } from '@/theme/palettes';
import { DIFFICULTIES, type Difficulty, type PlanExercise } from '@/schema';
import { setRowsFor, type ExerciseDraft } from '@/store/log';
import {
  canRemoveRow,
  commitDecision,
  isRowChecked,
  removeDecision,
  valueAt,
  type PendingEdits,
} from '@/store/set-editing';
import { useStoreActions } from '@/store/store';

/**
 * The Hero card: one exercise, with exactly one set expanded.
 *
 * Presentation only. The rules for what a tap means live in `src/store/set-editing.ts`
 * and are tested there, so this file cannot disagree with them. What stays here is
 * the set-editing state (active row, held-but-uncommitted edits, extra rows) and
 * the one region that reads and writes it; the rest is drawn by `hero/` and `ui/`.
 */
export const HeroCard = memo(function HeroCard({
  exercise,
  draft,
  dayNumber,
  exerciseIndex,
}: {
  exercise: PlanExercise;
  draft: ExerciseDraft;
  dayNumber: number;
  exerciseIndex: number;
}) {
  const { logSet, updateSet, removeSet, updateExercise } = useStoreActions();
  const pattern = getPattern(exercise.patternId);

  const implementOptions = implementsFor(exercise.patternId);
  const implement =
    draft.implement ?? exercise.implement ?? defaultImplementFor(exercise.patternId);

  const romOptions = romVariantsFor(exercise.patternId);
  const romVariant =
    draft.romVariant ?? exercise.romVariant ?? defaultRomVariantFor(exercise.patternId);

  const [extraRows, setExtraRows] = useState(0);
  const [pending, setPending] = useState<PendingEdits>({});

  /**
   * A done set tapped to correct. Null means "whatever comes next", the normal case:
   * the user should never have to choose a set to be on.
   */
  const [selected, setSelected] = useState<number | null>(null);

  const rows = setRowsFor(exercise, draft.sets, extraRows);

  const firstUnlogged = rows.findIndex((r) => !r.logged);
  // `selected` is clamped rather than trusted: removing a row shortens the list
  // underneath it, and a stale index would leave the Hero on nothing.
  const activeIndex =
    selected != null && selected < rows.length
      ? selected
      : firstUnlogged >= 0
        ? firstUnlogged
        : null;

  const patch = useCallback(
    (p: Partial<ExerciseDraft>) => updateExercise(dayNumber, exerciseIndex, p),
    [updateExercise, dayNumber, exerciseIndex],
  );

  /**
   * Notes are held here while typing and committed on blur, like the set steppers
   * do with `pending`. Writing through per keystroke would put a new `WeekDraft` in
   * the store per character, re-walking the week in `this-week.tsx` and changing the
   * sheet's `handleComponent` identity, which remounts the header. Re-seeded when the
   * draft's own value changes, so a late-revealed card or a remapped draft shows the
   * stored text.
   */
  const [notes, setNotes] = useState(draft.notes);
  const committed = useRef(draft.notes);
  if (draft.notes !== committed.current) {
    committed.current = draft.notes;
    setNotes(draft.notes);
  }

  const commitNotes = useCallback(() => {
    if (notes === committed.current) return;
    committed.current = notes;
    patch({ notes });
  }, [notes, patch]);

  const reduceMotion = useReducedMotion();

  /**
   * Set promotion: a layout spring so the next set rises into the Hero slot and reads
   * as the same object moving rather than teleporting. `undefined` under reduced
   * motion leaves the layout instant.
   */
  const promote = reduceMotion ? undefined : LinearTransition.springify().damping(18);

  const commitRow = (i: number) => {
    const decision = commitDecision(exercise, draft.sets, rows, pending, i);
    if (decision.mode === 'update') {
      updateSet(dayNumber, exerciseIndex, i, decision.value);
    } else {
      if (decision.freesExtraRow) setExtraRows((n) => Math.max(0, n - 1));
      logSet(dayNumber, exerciseIndex, decision.value);
    }

    setPending((p) => {
      const next = { ...p };
      delete next[i];
      return next;
    });
    // Hand the Hero back to the next set; staying on the one just logged invites a
    // double-log.
    setSelected(null);
  };

  /**
   * Every pending edit is dropped, not just this row's: `pending` is keyed by row
   * index, so removing a row would slide a held edit onto its neighbour.
   */
  const removeRow = (i: number) => {
    setPending({});
    setSelected(null);

    const decision = removeDecision(rows, i);
    if (decision.mode === 'removeLogged') removeSet(dayNumber, exerciseIndex, decision.index);
    else setExtraRows((n) => Math.max(0, n - 1));
  };

  const loaded = implement != null && isLoaded(implement);
  const active = activeIndex != null ? valueAt(rows, pending, activeIndex) : null;
  const editingDone = activeIndex != null && rows[activeIndex].logged;

  const { colourway, scheme } = useColourway();
  const activeRomCues = romVariant ? romOptions?.[romVariant]?.cues ?? [] : [];

  return (
    <RackPanel className="gap-5 p-4">
      <ExerciseHeader exercise={exercise} pattern={pattern} />

      {exercise.notes ? (
        <Text className="text-sm font-medium text-ink/70">{exercise.notes}</Text>
      ) : null}

      {/* Movements loaded more than one way get a picker. A single implement still
          shows its label on the ladder, since the label says whether the number is
          one dumbbell or the whole bar. */}
      {implementOptions.length > 1 ? (
        <View className="flex-row flex-wrap gap-2">
          {implementOptions.map((id) => (
            <Pill
              key={id}
              label={getImplement(id).label}
              selected={implement === id}
              onPress={() => patch({ implement: id })}
            />
          ))}
        </View>
      ) : null}

      {/* Range of motion is a second axis from implement (a calf raise off a platform
          vs flat-footed is a different movement), so it gets its own row. */}
      {romOptions && Object.keys(romOptions).length > 1 ? (
        <View className="flex-row flex-wrap gap-2">
          {Object.entries(romOptions).map(([id, variant]) => (
            <Pill
              key={id}
              label={variant.label}
              selected={romVariant === id}
              onPress={() => patch({ romVariant: id })}
            />
          ))}
        </View>
      ) : null}

      {/* Done sets, as receipts. Tap one to correct it; ✕ forgets it. */}
      {rows.some((r) => r.logged) ? (
        <Animated.View layout={promote} className="flex-row flex-wrap gap-2">
          {rows.map((row, i) =>
            row.logged ? (
              <Receipt
                key={i}
                reduceMotion={reduceMotion}
                index={i}
                weightKg={row.weightKg}
                reps={row.reps}
                loaded={loaded}
                editing={i === activeIndex}
                onPress={() => setSelected(i)}
                onRemove={() => removeRow(i)}
              />
            ) : null,
          )}
        </Animated.View>
      ) : null}

      {activeIndex != null && active != null ? (
        <Animated.View layout={promote} className="gap-3">
          <Text className="text-[11px] font-bold tracking-wider text-ink/50">
            {editingDone ? `FIXING SET ${activeIndex + 1}` : `SET ${activeIndex + 1}`}
          </Text>

          {loaded && implement ? (
            <>
              {/* The log-set pop: the only confirmation a set landed. Keyed on the
                  logged-set count so it replays on each log, which keeps it declarative;
                  driving a shared value from the commit handler is rejected by
                  `reactCompiler` when a `useAnimatedStyle` already reads it. */}
              <Animated.Text
                key={draft.sets.length}
                entering={reduceMotion ? undefined : popIn}
                className="text-center text-6xl font-black leading-none text-ink">
                {active.weightKg}
              </Animated.Text>
              <RungLadder
                implement={implement}
                value={active.weightKg}
                mark={exercise.targetWeightKg}
                onChange={(weightKg) =>
                  setPending((p) => ({ ...p, [activeIndex]: { ...active, weightKg } }))
                }
              />
            </>
          ) : null}

          <RepsRow
            reps={active.reps}
            onChange={(reps) => setPending((p) => ({ ...p, [activeIndex]: { ...active, reps } }))}
          />

          <Pressable
            onPress={() => commitRow(activeIndex)}
            accessibilityRole="button"
            accessibilityState={{ checked: isRowChecked(rows, pending, activeIndex) }}
            accessibilityLabel={
              editingDone ? `save your change to set ${activeIndex + 1}` : `log set ${activeIndex + 1}`
            }
            className="min-h-14 items-center justify-center rounded-control border-[3px] border-ink bg-action py-3 active:opacity-90">
            <Text className="text-lg font-black tracking-wide text-action-ink">
              {editingDone ? 'SAVE CHANGE' : 'LOG SET'}
            </Text>
          </Pressable>

          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={() => setExtraRows((n) => n + 1)}
              hitSlop={TEXT_ROW_SLOP}
              accessibilityRole="button"
              accessibilityLabel="add an empty set to fill in">
              <Text className="text-sm font-bold text-ink">+ Add set</Text>
            </Pressable>

            {canRemoveRow(exercise, draft.sets, rows, activeIndex) ? (
              <Pressable
                onPress={() => removeRow(activeIndex)}
                hitSlop={TEXT_ROW_SLOP}
                accessibilityRole="button"
                accessibilityLabel={`remove set ${activeIndex + 1}`}>
                <Text className="text-sm font-bold text-ink/50">✕ Remove set</Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : (
        /* Every planned set is in; the card still offers one more, since a good day is
           a real reason to add a set. */
        <Pressable
          onPress={() => setExtraRows((n) => n + 1)}
          accessibilityRole="button"
          accessibilityLabel="add another set"
          className="min-h-12 items-center justify-center rounded-control border-[3px] border-ink bg-chip py-2.5">
          <Text className="text-sm font-black text-ink">+ ANOTHER SET</Text>
        </Pressable>
      )}

      <View className="gap-2">
        <Text className="text-[11px] font-bold tracking-wider text-ink/50">HOW DID IT FEEL</Text>
        <View className="flex-row flex-wrap gap-2">
          {DIFFICULTIES.map((d) => {
            const selectedDifficulty = draft.difficulty === d;
            return (
              <Pill
                key={d}
                label={d}
                selected={selectedDifficulty}
                // Tapping the selected chip clears it, so an accidental rating is removable.
                onPress={() => patch({ difficulty: selectedDifficulty ? undefined : (d as Difficulty) })}
              />
            );
          })}
        </View>
      </View>

      <Pressable
        onPress={() => patch({ completed: !draft.completed })}
        accessibilityRole="switch"
        accessibilityState={{ checked: draft.completed }}
        className={`h-12 items-center justify-center rounded-control border-[3px] border-ink ${
          draft.completed ? 'bg-state' : 'bg-chip'
        }`}>
        <Text className="text-sm font-black tracking-wide text-ink">
          {draft.completed ? '✓ COMPLETED' : 'MARK COMPLETED'}
        </Text>
      </Pressable>

      {/* Free text, the one field the planner reads as prose. It is also where a swap
          under time pressure ends up ("did these instead"), so it must stay easy to
          reach. `BottomSheetTextInput`, not the RN one: it reports focus and blur to
          the enclosing sheet so the sheet can offset for the keyboard, and a plain
          `TextInput` would open underneath it. This card only renders inside the
          sheet. */}
      <BottomSheetTextInput
        value={notes}
        onChangeText={setNotes}
        onBlur={commitNotes}
        placeholder="Notes"
        accessibilityLabel="notes for this exercise"
        placeholderTextColor={paletteColor(colourway, scheme, 'mark')}
        multiline
        className="min-h-16 rounded-control border-[2.5px] border-ink bg-chip p-3 text-sm font-medium text-ink"
        textAlignVertical="top"
      />

      {pattern ? <CuesPanel pattern={pattern} romCues={activeRomCues} /> : null}
    </RackPanel>
  );
});
