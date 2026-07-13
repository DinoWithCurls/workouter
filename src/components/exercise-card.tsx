import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { LayoutAnimation, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Diagram } from '@/components/diagrams';
import { Chip } from '@/components/ui/chip';
import { Stepper } from '@/components/ui/stepper';
import { getPattern } from '@/data/movement-library';
import { DIFFICULTIES, Difficulty, PlanExercise } from '@/schema';
import { ExerciseDraft, setRowsFor } from '@/store/log';
import { useTheme } from '@/theme/use-theme';

/** Machine and dumbbell increments are rarely finer than this. */
const WEIGHT_STEP = 2.5;

export function ExerciseCard({
  exercise,
  draft,
  expanded,
  onToggleExpand,
  onLogSet,
  onUpdateSet,
  onRemoveSet,
  onPatch,
}: {
  exercise: PlanExercise;
  draft: ExerciseDraft;
  expanded: boolean;
  onToggleExpand: () => void;
  onLogSet: (set: { weightKg: number; reps: number }) => void;
  onUpdateSet: (index: number, set: { weightKg: number; reps: number }) => void;
  onRemoveSet: (index: number) => void;
  onPatch: (patch: Partial<ExerciseDraft>) => void;
}) {
  const { colors, shape, spacing, type } = useTheme();
  const pattern = getPattern(exercise.patternId);
  const [showSpotIt, setShowSpotIt] = useState(false);

  // Rows are derived, not stored: prefilled from the target until a set is
  // logged, then re-baselined off the last real set. See setRowsFor.
  const rows = setRowsFor(exercise, draft.sets);
  const [pending, setPending] = useState<Record<number, { weightKg: number; reps: number }>>({});

  const done = draft.completed;
  const cardBg = done ? colors.surfaceContainerLow : colors.surfaceContainer;

  const rowValue = (i: number) => pending[i] ?? { weightKg: rows[i].weightKg, reps: rows[i].reps };

  const clearPending = (i: number) =>
    setPending((p) => {
      const next = { ...p };
      delete next[i];
      return next;
    });

  /**
   * The check is a toggle, not a one-way commit.
   *
   * - Untouched row  -> log it.
   * - Logged row you haven't edited -> un-log it. Mis-tapping a set mid-workout
   *   has to be undoable with the same button that caused it.
   * - Logged row whose steppers you changed -> save the correction rather than
   *   deleting the set, since editing then tapping ✓ clearly means "that's what
   *   I actually did".
   */
  const commitRow = (i: number) => {
    const edited = pending[i] != null;

    if (rows[i].logged && !edited) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onRemoveSet(i);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (rows[i].logged) onUpdateSet(i, rowValue(i));
    else onLogSet(rowValue(i));
    clearPending(i);
  };

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onToggleExpand();
  };

  const targetWeightLabel =
    exercise.targetWeightKg == null ? 'bodyweight' : `${exercise.targetWeightKg} kg`;

  return (
    <View style={[styles.card, { backgroundColor: cardBg, borderRadius: shape.xl }]}>
      <Pressable onPress={toggleExpand} style={styles.header} accessibilityRole="button">
        <View style={styles.headerText}>
          <Text style={[type.titleMedium, { color: colors.onSurface }]}>
            {pattern?.name ?? exercise.patternId}
          </Text>
          <View style={styles.headerMeta}>
            <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>
              {(pattern?.muscle ?? '').toUpperCase()}
            </Text>
            {exercise.kneeCaution ? (
              <Text style={[type.labelSmall, { color: colors.tertiary }]}>· KNEE CAUTION</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.headerTargets}>
          <Text style={[type.titleSmall, { color: colors.onSurface }]}>
            {exercise.targetSets} × {exercise.targetReps}
          </Text>
          <Text style={[type.bodySmall, { color: colors.onSurfaceVariant }]}>
            {targetWeightLabel}
          </Text>
        </View>

        <ProgressPip
          done={draft.sets.length}
          total={exercise.targetSets}
          completed={done}
        />
      </Pressable>

      {expanded ? (
        <View style={[styles.body, { gap: spacing.lg }]}>
          <View style={styles.chipRow}>
            <Chip label={`Rest ${exercise.restSeconds}s`} />
            {exercise.kneeCaution ? <Chip label="Knee caution" tone="caution" /> : null}
          </View>

          {exercise.notes ? (
            <Text style={[type.bodyMedium, { color: colors.onSurfaceVariant }]}>
              {exercise.notes}
            </Text>
          ) : null}

          {/* Secondary by design: after a few weeks you stop reading this, so it
              shouldn't cost vertical space between you and the set rows. */}
          <View>
            <Pressable onPress={() => setShowSpotIt((s) => !s)} hitSlop={8}>
              <Text style={[type.labelLarge, { color: colors.primary }]}>
                {showSpotIt ? '− How to do it' : '+ How to do it'}
              </Text>
            </Pressable>

            {showSpotIt && pattern ? (
              <View
                style={[
                  styles.spotIt,
                  { backgroundColor: colors.surfaceContainerLowest, borderRadius: shape.lg },
                ]}>
                <View style={styles.spotItTop}>
                  <Diagram
                    patternId={exercise.patternId}
                    stroke={colors.onSurfaceVariant}
                    accent={colors.primary}
                    size={120}
                  />
                  <View style={styles.spotItText}>
                    <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>
                      SPOT IT
                    </Text>
                    <Text style={[type.bodyMedium, { color: colors.onSurface }]}>
                      {pattern.spotIt}
                    </Text>
                  </View>
                </View>

                <View style={{ gap: spacing.xs }}>
                  <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>FORM</Text>
                  {pattern.cues.map((cue, i) => (
                    <View key={i} style={styles.cue}>
                      <Text style={[type.bodyMedium, { color: colors.primary }]}>·</Text>
                      <Text style={[type.bodyMedium, styles.cueText, { color: colors.onSurface }]}>
                        {cue}
                      </Text>
                    </View>
                  ))}
                </View>

                <Pressable onPress={() => Linking.openURL(pattern.youtube)} hitSlop={8}>
                  <Text style={[type.labelMedium, { color: colors.primary }]}>
                    Watch on YouTube ↗
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          <View style={{ gap: spacing.sm }}>
            <View style={styles.setHeader}>
              <Text style={[type.labelSmall, styles.setIndexHeader, { color: colors.onSurfaceVariant }]} />
              <Text style={[type.labelSmall, styles.colHeader, { color: colors.onSurfaceVariant }]}>
                KG
              </Text>
              <Text style={[type.labelSmall, styles.colHeader, { color: colors.onSurfaceVariant }]}>
                REPS
              </Text>
              <View style={styles.checkHeader} />
            </View>

            {rows.map((row, i) => {
              const value = rowValue(i);
              const dirty =
                pending[i] != null &&
                (pending[i].weightKg !== row.weightKg || pending[i].reps !== row.reps);

              return (
                <View key={i} style={styles.setRow}>
                  <Text style={[type.labelLarge, styles.setIndex, { color: colors.onSurfaceVariant }]}>
                    {i + 1}
                  </Text>

                  <Stepper
                    value={value.weightKg}
                    step={WEIGHT_STEP}
                    label="weight in kilograms"
                    onChange={(weightKg) => setPending((p) => ({ ...p, [i]: { ...value, weightKg } }))}
                  />
                  <Stepper
                    value={value.reps}
                    step={1}
                    label="reps"
                    onChange={(reps) => setPending((p) => ({ ...p, [i]: { ...value, reps } }))}
                  />

                  <Pressable
                    onPress={() => commitRow(i)}
                    hitSlop={6}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: row.logged && !dirty }}
                    accessibilityLabel={
                      row.logged && !dirty
                        ? `set ${i + 1} logged — tap to undo`
                        : `log set ${i + 1}`
                    }
                    style={[
                      styles.check,
                      {
                        borderRadius: shape.full,
                        backgroundColor: row.logged && !dirty ? colors.primary : 'transparent',
                        borderColor: row.logged && !dirty ? colors.primary : colors.outline,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.checkGlyph,
                        { color: row.logged && !dirty ? colors.onPrimary : colors.outline },
                      ]}>
                      ✓
                    </Text>
                  </Pressable>
                </View>
              );
            })}

            <Pressable
              onPress={() => {
                const last = draft.sets[draft.sets.length - 1] ?? {
                  weightKg: exercise.targetWeightKg ?? 0,
                  reps: rows[0]?.reps ?? 0,
                };
                onLogSet(last);
              }}
              hitSlop={8}
              style={styles.addSet}>
              <Text style={[type.labelLarge, { color: colors.primary }]}>+ Add set</Text>
            </Pressable>
          </View>

          <View style={{ gap: spacing.sm }}>
            <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>HOW DID IT FEEL</Text>
            <View style={styles.chipRow}>
              {DIFFICULTIES.map((d) => {
                const selected = draft.difficulty === d;
                return (
                  <Chip
                    key={d}
                    label={d}
                    selected={selected}
                    tone={selected ? (d === "couldn't complete" ? 'error' : 'primary') : 'neutral'}
                    onPress={() => {
                      Haptics.selectionAsync();
                      // Tapping the selected chip clears it — a difficulty you
                      // picked by accident has to be removable.
                      onPatch({ difficulty: selected ? undefined : (d as Difficulty) });
                    }}
                  />
                );
              })}
            </View>
          </View>

          <View style={styles.toggleRow}>
            <Toggle
              label="Completed"
              value={draft.completed}
              onChange={(completed) => {
                Haptics.impactAsync(
                  completed ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light,
                );
                onPatch({ completed });
              }}
            />
            <Toggle
              label="Knee pain"
              tone="caution"
              value={draft.kneePain}
              onChange={(kneePain) => onPatch({ kneePain })}
            />
          </View>

          <TextInput
            value={draft.notes}
            onChangeText={(notes) => onPatch({ notes })}
            placeholder="Notes"
            placeholderTextColor={colors.onSurfaceVariant}
            multiline
            style={[
              type.bodyMedium,
              styles.notes,
              {
                color: colors.onSurface,
                backgroundColor: colors.surfaceContainerLowest,
                borderRadius: shape.md,
              },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Sets logged out of sets planned, without spending a whole row on it. */
function ProgressPip({ done, total, completed }: { done: number; total: number; completed: boolean }) {
  const { colors } = useTheme();

  return (
    <View style={styles.pips}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.pip,
            {
              backgroundColor: i < done ? colors.primary : 'transparent',
              borderColor: completed ? colors.primary : colors.outlineVariant,
            },
          ]}
        />
      ))}
    </View>
  );
}

function Toggle({
  label,
  value,
  onChange,
  tone = 'primary',
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  tone?: 'primary' | 'caution';
}) {
  const { colors, shape, type } = useTheme();
  const on = tone === 'caution' ? colors.tertiaryContainer : colors.primaryContainer;
  const onFg = tone === 'caution' ? colors.onTertiaryContainer : colors.onPrimaryContainer;

  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={[
        styles.toggle,
        {
          borderRadius: shape.full,
          backgroundColor: value ? on : 'transparent',
          borderColor: value ? on : colors.outline,
        },
      ]}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}>
      <Text style={[type.labelLarge, { color: value ? onFg : colors.onSurfaceVariant }]}>
        {value ? '✓ ' : ''}
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  headerText: { flex: 1, gap: 2 },
  headerMeta: { flexDirection: 'row', gap: 4 },
  headerTargets: { alignItems: 'flex-end' },
  body: { paddingHorizontal: 16, paddingBottom: 16 },

  pips: { gap: 3, marginLeft: 4 },
  pip: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  spotIt: { gap: 16, padding: 12, marginTop: 8 },
  spotItTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  spotItText: { flex: 1, gap: 2 },
  cue: { flexDirection: 'row', gap: 8 },
  cueText: { flex: 1 },

  // Everything here is sized to guarantee the check button survives on a narrow
  // screen: the index and the check are fixed, the two steppers flex into
  // whatever is left.
  setHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  setIndexHeader: { width: 14 },
  colHeader: { flex: 1, textAlign: 'center' },
  checkHeader: { width: 48 },

  setRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  setIndex: { width: 14, textAlign: 'center' },
  check: {
    width: 48,
    height: 48,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkGlyph: { fontSize: 22, fontWeight: '600' },
  addSet: { paddingVertical: 8, paddingLeft: 20 },

  toggleRow: { flexDirection: 'row', gap: 8 },
  toggle: { paddingHorizontal: 16, height: 40, justifyContent: 'center', borderWidth: 1 },

  notes: { minHeight: 64, padding: 12, textAlignVertical: 'top' },
});
