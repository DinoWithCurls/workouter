import * as Haptics from 'expo-haptics';
import React, { memo, useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { RackPanel } from '@/components/ui/rack';
import { RungLadder } from '@/components/ui/rung-ladder';
import {
  defaultImplementFor,
  getImplement,
  implementsFor,
  isLoaded,
} from '@/data/gym-profile';
import { getPattern } from '@/data/movement-library';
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
 * A **new component rather than an edit of `exercise-card.tsx`**, on purpose.
 * The accordion path stays alive and working until the bottom sheet lands, so
 * there is never a commit where the app is half-rebuilt and a session cannot be
 * logged. Only this card's *container* changes when the sheet arrives — the card
 * itself is not throwaway.
 *
 * It is **presentation only**. Every rule about what a tap means already lives
 * in `src/store/set-editing.ts`, tested directly; reimplementing any of it here
 * would mean the accordion and the Hero could disagree about what "✓" does while
 * both look correct.
 *
 * Deferred from this first cut, deliberately: the notes field, the "how to do
 * it" drawer, and the figure. What proves the language is the Hero and the
 * ladder on a real phone, and those three cost vertical space in the way of it.
 * The accordion still carries them until the sheet lands.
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

  const commitRow = (i: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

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
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPending({});
    setSelected(null);

    const decision = removeDecision(rows, i);
    if (decision.mode === 'removeLogged') removeSet(dayNumber, exerciseIndex, decision.index);
    else setExtraRows((n) => Math.max(0, n - 1));
  };

  const loaded = implement != null && isLoaded(implement);
  const active = activeIndex != null ? valueAt(rows, pending, activeIndex) : null;
  const editingDone = activeIndex != null && rows[activeIndex].logged;

  return (
    <RackPanel className="gap-5 p-4">
      <View className="flex-row items-start gap-3">
        <View className="flex-1">
          <Text className="text-xl font-black text-ink" numberOfLines={2}>
            {pattern?.name ?? exercise.patternId}
          </Text>
          <Text className="text-[11px] font-bold tracking-wider text-ink/50">
            {(pattern?.muscle ?? '').toUpperCase()}
          </Text>
        </View>

        <View className="items-end">
          <Text className="text-base font-black text-ink">
            {exercise.targetSets} × {exercise.targetReps}
          </Text>
          <Text className="text-[11px] font-bold text-ink/50">
            {exercise.targetWeightKg == null ? 'bodyweight' : `${exercise.targetWeightKg} kg`}
          </Text>
        </View>
      </View>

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

      {/* Done sets, as receipts. Tap one to correct it; ✕ forgets it. */}
      {rows.some((r) => r.logged) ? (
        <View className="flex-row flex-wrap gap-2">
          {rows.map((row, i) =>
            row.logged ? (
              <Receipt
                key={i}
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
        </View>
      ) : null}

      {activeIndex != null && active != null ? (
        <View className="gap-3">
          <Text className="text-[11px] font-bold tracking-wider text-ink/50">
            {editingDone ? `FIXING SET ${activeIndex + 1}` : `SET ${activeIndex + 1}`}
          </Text>

          {loaded && implement ? (
            <>
              <Text className="text-center text-6xl font-black leading-none text-ink">
                {active.weightKg}
              </Text>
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
            className="h-14 items-center justify-center rounded-control border-[3px] border-ink bg-action active:opacity-90">
            <Text className="text-lg font-black tracking-wide text-action-ink">
              {editingDone ? 'SAVE CHANGE' : 'LOG SET'}
            </Text>
          </Pressable>

          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setExtraRows((n) => n + 1);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="add an empty set to fill in">
              <Text className="text-sm font-bold text-ink">+ Add set</Text>
            </Pressable>

            {canRemoveRow(exercise, draft.sets, rows, activeIndex) ? (
              <Pressable
                onPress={() => removeRow(activeIndex)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`remove set ${activeIndex + 1}`}>
                <Text className="text-sm font-bold text-ink/50">✕ Remove set</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : (
        /* Every planned set is in. The card still has to offer one more, because
           a day that felt good is a real reason to add a set. */
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            setExtraRows((n) => n + 1);
          }}
          accessibilityRole="button"
          accessibilityLabel="add another set"
          className="h-12 items-center justify-center rounded-control border-[3px] border-ink bg-chip">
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
        onPress={() => {
          Haptics.impactAsync(
            draft.completed ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium,
          );
          patch({ completed: !draft.completed });
        }}
        accessibilityRole="switch"
        accessibilityState={{ checked: draft.completed }}
        className={`h-12 items-center justify-center rounded-control border-[3px] border-ink ${
          draft.completed ? 'bg-state' : 'bg-chip'
        }`}>
        <Text className="text-sm font-black tracking-wide text-ink">
          {draft.completed ? '✓ COMPLETED' : 'MARK COMPLETED'}
        </Text>
      </Pressable>
    </RackPanel>
  );
});

/** A logged set, compact. Tap to correct it, ✕ to forget it. */
function Receipt({
  index,
  weightKg,
  reps,
  loaded,
  editing,
  onPress,
  onRemove,
}: {
  index: number;
  weightKg: number;
  reps: number;
  loaded: boolean;
  editing: boolean;
  onPress: () => void;
  onRemove: () => void;
}) {
  return (
    <View
      className={`flex-row items-center rounded-control border-[2.5px] border-ink ${
        editing ? 'bg-state' : 'bg-chip'
      }`}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`set ${index + 1}, ${loaded ? `${weightKg} kilograms, ` : ''}${reps} reps — edit`}
        className="py-1.5 pl-2.5 pr-1.5">
        <Text className="text-sm font-black text-ink">
          {loaded ? `${weightKg} × ${reps}` : `${reps} reps`}
        </Text>
      </Pressable>

      <Pressable
        onPress={onRemove}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`remove set ${index + 1}`}
        className="py-1.5 pl-1 pr-2.5">
        <Text className="text-xs font-bold text-ink/50">✕</Text>
      </Pressable>
    </View>
  );
}

/**
 * Reps stay a ± stepper rather than joining the ladder. There are only a handful
 * of values in play and no rack to model — a second sliding control would be two
 * things to aim at where one is the decision.
 */
function RepsRow({ reps, onChange }: { reps: number; onChange: (next: number) => void }) {
  const bump = (dir: 1 | -1) => {
    const next = Math.max(0, reps + dir);
    if (next === reps) return;
    Haptics.selectionAsync();
    onChange(next);
  };

  return (
    <View className="flex-row items-center justify-center gap-4">
      <RepKey glyph="−" label="decrease reps" onPress={() => bump(-1)} />
      <View className="items-center">
        <Text className="text-3xl font-black leading-none text-ink">{reps}</Text>
        <Text className="text-[10px] font-bold tracking-wider text-ink/50">REPS</Text>
      </View>
      <RepKey glyph="+" label="increase reps" onPress={() => bump(1)} />
    </View>
  );
}

function RepKey({ glyph, label, onPress }: { glyph: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-12 w-12 items-center justify-center rounded-control border-[3px] border-ink bg-chip active:bg-state">
      <Text className="text-2xl font-black leading-none text-ink">{glyph}</Text>
    </Pressable>
  );
}

function Pill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`rounded-full border-[2.5px] border-ink px-3 py-1.5 ${
        selected ? 'bg-state' : 'bg-chip'
      }`}>
      <Text className="text-xs font-bold text-ink">{label}</Text>
    </Pressable>
  );
}
