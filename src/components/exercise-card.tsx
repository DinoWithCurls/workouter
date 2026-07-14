import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { LayoutAnimation, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Diagram } from '@/components/diagrams';
import { Chip } from '@/components/ui/chip';
import { Stepper } from '@/components/ui/stepper';
import { getPattern } from '@/data/movement-library';
import { DIFFICULTIES, Difficulty, PlanExercise } from '@/schema';
import { baseRowCount, ExerciseDraft, setRowsFor } from '@/store/log';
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

  // Rows you asked for beyond the plan. Held here rather than in the log,
  // because an empty row is not a set — it becomes real only when you tap ✓.
  const [extraRows, setExtraRows] = useState(0);

  // Rows are derived, not stored: prefilled from the target until a set is
  // logged, then re-baselined off the last real set. See setRowsFor.
  const rows = setRowsFor(exercise, draft.sets, extraRows);
  const [pending, setPending] = useState<Record<number, { weightKg: number; reps: number }>>({});

  const done = draft.completed;
  const cardBg = done ? colors.surfaceContainerLow : colors.surfaceContainer;

  const rowValue = (i: number) => pending[i] ?? { weightKg: rows[i].weightKg, reps: rows[i].reps };

  /** True for a row that exists only because you tapped "+ Add set". */
  const isExtra = (i: number) => i >= baseRowCount(exercise, draft.sets);

  const clearPending = (i: number) =>
    setPending((p) => {
      const next = { ...p };
      delete next[i];
      return next;
    });

  /**
   * ✓ does one thing: it records what the steppers say.
   *
   * It used to also be the delete button — a logged row you hadn't edited would
   * *un*-log on a second tap. That was the only way to remove a set, it was
   * invisible (the sole clue was an accessibility label), and it disarmed itself:
   * nudging a stepper turned the delete silently back into a save, so the natural
   * way to get rid of an unwanted row — poke at it — was exactly what made it
   * permanent. It fabricated a set in week 1. Removal is now its own button.
   */
  const commitRow = (i: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (rows[i].logged) {
      onUpdateSet(i, rowValue(i));
    } else {
      // Logging an extra row makes it a real set, so it stops being an extra —
      // otherwise the row count would grow by one every time you filled one in.
      if (isExtra(i)) setExtraRows((n) => Math.max(0, n - 1));
      onLogSet(rowValue(i));
    }

    clearPending(i);
  };

  /**
   * Removing a row means two different things, and the user should not have to
   * know which: an unlogged extra row was never data, so it just goes away; a
   * logged set has to come out of the log.
   *
   * Every pending edit is dropped, not just this row's. `pending` is keyed by row
   * index, and removing a row shifts every row below it up — so a held edit on
   * set 3 would silently land on what used to be set 4. Losing an uncommitted
   * stepper nudge is cheap; writing it onto the wrong set is not.
   */
  const removeRow = (i: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPending({});

    if (rows[i].logged) onRemoveSet(i);
    else setExtraRows((n) => Math.max(0, n - 1));
  };

  /** Nothing to remove on a planned row you simply haven't done yet. */
  const canRemove = (i: number) => rows[i].logged || isExtra(i);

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
                        ? `set ${i + 1} logged`
                        : row.logged
                          ? `save your change to set ${i + 1}`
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

                  {/* Removal has to be visible. When it was hidden behind a second
                      tap on ✓, an accidental row could not be got rid of — and the
                      obvious thing to try instead made it permanent. */}
                  {canRemove(i) ? (
                    <Pressable
                      onPress={() => removeRow(i)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={
                        row.logged ? `remove set ${i + 1}` : `remove empty set ${i + 1}`
                      }
                      style={[styles.remove, { borderRadius: shape.full }]}>
                      <Text style={[styles.removeGlyph, { color: colors.onSurfaceVariant }]}>✕</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.remove} />
                  )}
                </View>
              );
            })}

            {/* Adds an empty row to fill in — it is not a set until you tap ✓.
                This used to copy the previous set straight into the log, which
                recorded a set that was never performed. */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setExtraRows((n) => n + 1);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="add an empty set to fill in"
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
  // screen: the index, the check and the remove are fixed, the two steppers flex
  // into whatever is left. The header spacer must match check + gap + remove, or
  // the KG/REPS labels drift off their columns.
  setHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  setIndexHeader: { width: 14 },
  colHeader: { flex: 1, textAlign: 'center' },
  checkHeader: { width: 48 + 6 + 32 },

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
  // Deliberately quieter than ✓ — a plain glyph, no border, no fill. It has to be
  // findable without competing with the button you press forty times a session.
  // The empty View that stands in for it on a non-removable row keeps the ✓
  // aligned down the column.
  remove: { width: 32, height: 48, alignItems: 'center', justifyContent: 'center' },
  removeGlyph: { fontSize: 18, fontWeight: '500' },
  addSet: { paddingVertical: 8, paddingLeft: 20 },

  toggleRow: { flexDirection: 'row', gap: 8 },
  toggle: { paddingHorizontal: 16, height: 40, justifyContent: 'center', borderWidth: 1 },

  notes: { minHeight: 64, padding: 12, textAlignVertical: 'top' },
});
