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
 * It is **presentation only**. Every rule about what a tap means already lives
 * in `src/store/set-editing.ts`, tested directly; reimplementing any of it here
 * would mean two callers could disagree about what "✓" does while both look
 * correct.
 *
 * **What stays in this file, after the split:** the set-editing state — which row
 * is active, what is held but not committed, how many extra rows exist — and the
 * one region that reads and writes it. Everything that could be handed props and
 * asked to draw is now a file in `hero/`, and `Pill` is in `ui/` because it does
 * not know what it is selecting. The split lines were already drawn inside this
 * file; they are just files now.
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
   * A done set you tapped to correct. Null means "whatever comes next", which is
   * the normal case — you should never have to choose a set to be on.
   */
  const [selected, setSelected] = useState<number | null>(null);

  const rows = setRowsFor(exercise, draft.sets, extraRows);

  const firstUnlogged = rows.findIndex((r) => !r.logged);
  // `selected` is clamped rather than trusted: removing a row shortens the list
  // underneath it, and a stale index would put the Hero on nothing at all.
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
   * Notes are held here while you type and committed on blur — the same bargain
   * the set steppers already make with `pending`.
   *
   * Writing through on every keystroke put a new `WeekDraft` into the store per
   * character, and the store is what the whole screen hangs off: `this-week.tsx`
   * re-walked the entire week twice (`buildLogJson`, `findMissingDifficulty`) and
   * the sheet's `handleComponent` changed identity, which React reads as a new
   * component *type* — so the grabber, the title and the segment bar unmounted and
   * remounted, per character, while you typed.
   *
   * Seeded from the draft and re-seeded when the draft's own value changes, so a
   * card revealed later, or one whose notes were replaced by a remap, still shows
   * the stored text rather than a stale local copy.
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
   * Set promotion. Without a layout spring the next set does not *rise* into the
   * Hero slot — it teleports, and the done set vanishes and reappears as a chip
   * somewhere above. This is what makes the two read as the same object moving.
   * `undefined` under reduced motion leaves the layout instant rather than slow.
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
    // Hand the Hero back to the next set. Staying on the one just logged is how
    // you double-log a set without noticing.
    setSelected(null);
  };

  /**
   * Every pending edit is dropped, not just this row's — `pending` is keyed by
   * row index, so removing a row would slide a held edit onto its neighbour.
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

      {/* Movements loaded more than one way get a picker. Movements with a single
          implement still show its label on the ladder, unpressable — the label is
          what says whether the number means one dumbbell or the whole bar. */}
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

      {/* Range of motion is a second axis from implement — calf_raise off a
          platform vs flat-footed is the same machine, a different movement — so
          it gets its own row rather than being folded into the picker above. */}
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
              {/* The log-set pop — the one piece of motion doing real work rather
                  than decorating, and now the *only* confirmation a set landed.
                  Visible progress is the only fuel this app has, and with
                  `expo-haptics` gone there is no buzz to fall back on: without
                  this, the number would simply stop being there.

                  Keyed on the logged-set count so it replays on each log, which
                  makes it *declarative* — the alternative was driving a shared
                  value from the commit handler, and `reactCompiler` rejects
                  writing to a shared value that a `useAnimatedStyle` already
                  reads. This has no such value to write. */}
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
        /* Every planned set is in. The card still has to offer one more, because
           a day that felt good is a real reason to add a set. */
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
                // Tapping the selected chip clears it — a rating picked by
                // accident has to be removable.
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

      {/* Free text, and the one field the coach reads as prose. It is also where
          a swap under time pressure ends up ("did these instead"), so it must
          not be harder to reach than the thing it explains.

          `BottomSheetTextInput`, not the RN one: it reports focus and blur to the
          enclosing sheet, which is what lets the sheet offset itself by the
          keyboard. A plain `TextInput` here focuses without the sheet ever
          knowing, and the field opens underneath the keyboard — the bug that
          started all of this. This component only ever renders inside the sheet,
          so the coupling is real rather than incidental. */}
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
