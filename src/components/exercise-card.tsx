import * as Haptics from 'expo-haptics';
import React, { memo, useCallback, useState } from 'react';
import { LayoutAnimation, Linking, Pressable, Text, TextInput, View } from 'react-native';

import { Diagram } from '@/components/diagrams';
import { Chip } from '@/components/ui/chip';
import { Stepper } from '@/components/ui/stepper';
import {
  defaultImplementFor,
  getImplement,
  implementsFor,
  isLoaded,
  nextRung,
  prevRung,
  snapToRung,
} from '@/data/gym-profile';
import { defaultRomVariantFor, getPattern, romVariantsFor } from '@/data/movement-library';
import { DIFFICULTIES, Difficulty, PlanExercise } from '@/schema';
import { baseRowCount, ExerciseDraft, setRowsFor } from '@/store/log';
import { useStoreActions } from '@/store/store';
import { makeStyles, useTheme } from '@/theme/use-theme';

/** Emergency fallback only — every real movement resolves an implement. */
const WEIGHT_STEP = 2.5;

type SetValue = { weightKg: number; reps: number };

export const ExerciseCard = memo(function ExerciseCard({
  exercise,
  draft,
  dayNumber,
  exerciseIndex,
  expanded,
  onToggleExpand,
}: {
  exercise: PlanExercise;
  draft: ExerciseDraft;
  dayNumber: number;
  exerciseIndex: number;
  expanded: boolean;
  /** Takes the index so one handler can serve every card. */
  onToggleExpand: (index: number) => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { logSet, updateSet, removeSet, updateExercise } = useStoreActions();

  const pattern = getPattern(exercise.patternId);
  const [showSpotIt, setShowSpotIt] = useState(false);

  // The plan names an implement; the log records the one actually used, which
  // can differ if a swap happened at the rack. Draft wins once you've picked one.
  const implementOptions = implementsFor(exercise.patternId);
  const implement =
    draft.implement ?? exercise.implement ?? defaultImplementFor(exercise.patternId);

  const romOptions = romVariantsFor(exercise.patternId);
  const romVariant =
    draft.romVariant ?? exercise.romVariant ?? defaultRomVariantFor(exercise.patternId);
  const activeRomCues = romVariant ? romOptions?.[romVariant]?.cues ?? [] : [];

  // Rows you asked for beyond the plan. Held here rather than in the log, because
  // an empty row is not a set — it becomes one only when you tap ✓.
  const [extraRows, setExtraRows] = useState(0);
  const [pending, setPending] = useState<Record<number, SetValue>>({});

  // Rows are derived, not stored: prefilled from the target until a set is logged,
  // then re-baselined off the last real set. See setRowsFor.
  const rows = setRowsFor(exercise, draft.sets, extraRows);

  const rowValue = (i: number): SetValue =>
    pending[i] ?? { weightKg: rows[i].weightKg, reps: rows[i].reps };

  /** True for a row that exists only because you tapped "+ Add set". */
  const isExtra = (i: number) => i >= baseRowCount(exercise, draft.sets);

  /** Nothing to remove on a planned row you simply haven't done yet. */
  const canRemove = (i: number) => rows[i].logged || isExtra(i);

  /** ✓ records what the steppers say. It is not also the delete button. */
  const commitRow = (i: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (rows[i].logged) {
      updateSet(dayNumber, exerciseIndex, i, rowValue(i));
    } else {
      // Logging an extra row makes it a real set, so it stops being an extra —
      // otherwise the row count would grow by one every time you filled one in.
      if (isExtra(i)) setExtraRows((n) => Math.max(0, n - 1));
      logSet(dayNumber, exerciseIndex, rowValue(i));
    }

    setPending((p) => {
      const next = { ...p };
      delete next[i];
      return next;
    });
  };

  /**
   * Every pending edit is dropped, not just this row's: `pending` is keyed by row
   * index, and removing a row shifts everything below it up, so a held edit on
   * set 3 would silently land on what used to be set 4.
   */
  const removeRow = (i: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPending({});

    if (rows[i].logged) removeSet(dayNumber, exerciseIndex, i);
    else setExtraRows((n) => Math.max(0, n - 1));
  };

  const patch = useCallback(
    (p: Partial<ExerciseDraft>) => updateExercise(dayNumber, exerciseIndex, p),
    [updateExercise, dayNumber, exerciseIndex],
  );

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onToggleExpand(exerciseIndex);
  };

  const targetWeightLabel =
    exercise.targetWeightKg == null ? 'bodyweight' : `${exercise.targetWeightKg} kg`;

  return (
    <View style={[styles.card, draft.completed && styles.cardDone]}>
      <Pressable onPress={toggleExpand} style={styles.header} accessibilityRole="button">
        <View style={styles.headerText}>
          <Text style={styles.name}>{pattern?.name ?? exercise.patternId}</Text>
          <View style={styles.headerMeta}>
            <Text style={styles.muscle}>{(pattern?.muscle ?? '').toUpperCase()}</Text>
            {exercise.kneeCaution ? <Text style={styles.kneeFlag}>· KNEE CAUTION</Text> : null}
          </View>
        </View>

        <View style={styles.headerTargets}>
          <Text style={styles.targetSets}>
            {exercise.targetSets} × {exercise.targetReps}
          </Text>
          <Text style={styles.targetWeight}>{targetWeightLabel}</Text>
        </View>

        <ProgressPip
          done={draft.sets.length}
          total={exercise.targetSets}
          completed={draft.completed}
        />
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          <View style={styles.chipRow}>
            <Chip label={`Rest ${exercise.restSeconds}s`} />
            {exercise.kneeCaution ? <Chip label="Knee caution" tone="caution" /> : null}
          </View>

          {/* Only movements loaded more than one way here get a picker — e.g.
              bicep_curl as dumbbell, barbell, or machine each have a different
              weight basis. Single-implement movements have nothing to choose. */}
          {implementOptions.length > 1 ? (
            <View style={styles.chipRow}>
              {implementOptions.map((id) => (
                <Chip
                  key={id}
                  label={getImplement(id).label}
                  selected={implement === id}
                  onPress={() => {
                    Haptics.selectionAsync();
                    patch({ implement: id });
                  }}
                />
              ))}
            </View>
          ) : null}

          {/* Range of motion is a second axis from implement — e.g. calf_raise's
              platform vs flat-footed — not folded into the implement picker. */}
          {romOptions && Object.keys(romOptions).length > 1 ? (
            <View style={styles.chipRow}>
              {Object.entries(romOptions).map(([id, variant]) => (
                <Chip
                  key={id}
                  label={variant.label}
                  selected={romVariant === id}
                  onPress={() => {
                    Haptics.selectionAsync();
                    patch({ romVariant: id });
                  }}
                />
              ))}
            </View>
          ) : null}

          {exercise.notes ? <Text style={styles.notesText}>{exercise.notes}</Text> : null}

          {/* Secondary by design: after a few weeks you stop reading this, so it
              shouldn't cost vertical space between you and the set rows. */}
          <View>
            <Pressable onPress={() => setShowSpotIt((s) => !s)} hitSlop={8}>
              <Text style={styles.spotItToggle}>
                {showSpotIt ? '− How to do it' : '+ How to do it'}
              </Text>
            </Pressable>

            {showSpotIt && pattern ? (
              <View style={styles.spotIt}>
                <View style={styles.spotItTop}>
                  <Diagram
                    patternId={exercise.patternId}
                    stroke={colors.onSurfaceVariant}
                    accent={colors.primary}
                    size={120}
                  />
                  <View style={styles.spotItText}>
                    <Text style={styles.sectionLabel}>SPOT IT</Text>
                    <Text style={styles.bodyText}>{pattern.spotIt}</Text>
                  </View>
                </View>

                <View style={styles.cues}>
                  <Text style={styles.sectionLabel}>FORM</Text>
                  {[...activeRomCues, ...pattern.cues].map((cue, i) => (
                    <View key={i} style={styles.cue}>
                      <Text style={styles.bullet}>·</Text>
                      <Text style={[styles.bodyText, styles.cueText]}>{cue}</Text>
                    </View>
                  ))}
                </View>

                <Pressable onPress={() => Linking.openURL(pattern.youtube)} hitSlop={8}>
                  <Text style={styles.link}>Watch on YouTube ↗</Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          <View style={styles.sets}>
            <View style={styles.setHeader}>
              <Text style={styles.setIndexHeader} />
              <Text style={styles.colHeader}>KG</Text>
              <Text style={styles.colHeader}>REPS</Text>
              <View style={styles.actionsHeader} />
            </View>

            {rows.map((row, i) => {
              const value = rowValue(i);
              const dirty =
                pending[i] != null &&
                (pending[i].weightKg !== row.weightKg || pending[i].reps !== row.reps);
              const checked = row.logged && !dirty;

              return (
                <View key={i} style={styles.setRow}>
                  <Text style={styles.setIndex}>{i + 1}</Text>

                  {implement && isLoaded(implement) ? (
                    <Stepper
                      value={value.weightKg}
                      step={WEIGHT_STEP}
                      label="weight in kilograms"
                      ladder={{
                        next: (v) => nextRung(implement, v),
                        prev: (v) => prevRung(implement, v),
                        snap: (v) => snapToRung(implement, v),
                      }}
                      onChange={(weightKg) =>
                        setPending((p) => ({ ...p, [i]: { ...value, weightKg } }))
                      }
                    />
                  ) : (
                    <View style={styles.noWeight} />
                  )}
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
                    accessibilityState={{ checked }}
                    accessibilityLabel={
                      checked
                        ? `set ${i + 1} logged`
                        : row.logged
                          ? `save your change to set ${i + 1}`
                          : `log set ${i + 1}`
                    }
                    style={[styles.check, checked ? styles.checkOn : styles.checkOff]}>
                    <Text style={[styles.checkGlyph, checked && styles.checkGlyphOn]}>✓</Text>
                  </Pressable>

                  {canRemove(i) ? (
                    <Pressable
                      onPress={() => removeRow(i)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={
                        row.logged ? `remove set ${i + 1}` : `remove empty set ${i + 1}`
                      }
                      style={styles.remove}>
                      <Text style={styles.removeGlyph}>✕</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.remove} />
                  )}
                </View>
              );
            })}

            {/* Adds an empty row to fill in — it is not a set until you tap ✓. */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setExtraRows((n) => n + 1);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="add an empty set to fill in"
              style={styles.addSet}>
              <Text style={styles.addSetLabel}>+ Add set</Text>
            </Pressable>
          </View>

          <View style={styles.difficulty}>
            <Text style={styles.sectionLabel}>HOW DID IT FEEL</Text>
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
                      patch({ difficulty: selected ? undefined : (d as Difficulty) });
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
                patch({ completed });
              }}
            />
            <Toggle
              label="Knee pain"
              tone="caution"
              value={draft.kneePain}
              onChange={(kneePain) => patch({ kneePain })}
            />
          </View>

          <TextInput
            value={draft.notes}
            onChangeText={(notes) => patch({ notes })}
            placeholder="Notes"
            placeholderTextColor={colors.onSurfaceVariant}
            multiline
            style={styles.notesInput}
          />
        </View>
      ) : null}
    </View>
  );
});

/** Sets logged out of sets planned, without spending a whole row on it. */
function ProgressPip({ done, total, completed }: { done: number; total: number; completed: boolean }) {
  const styles = useStyles();

  return (
    <View style={styles.pips}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.pip,
            i < done && styles.pipFilled,
            completed && styles.pipCompletedBorder,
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
  const styles = useStyles();
  const on = tone === 'caution' ? styles.toggleOnCaution : styles.toggleOnPrimary;
  const fg = tone === 'caution' ? styles.toggleFgCaution : styles.toggleFgPrimary;

  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={[styles.toggle, value ? on : styles.toggleOff]}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}>
      <Text style={[styles.toggleLabel, value ? fg : styles.toggleFgOff]}>
        {value ? '✓ ' : ''}
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, shape, spacing, type }) => ({
  card: { overflow: 'hidden', borderRadius: shape.xl, backgroundColor: colors.surfaceContainer },
  cardDone: { backgroundColor: colors.surfaceContainerLow },

  header: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  headerText: { flex: 1, gap: 2 },
  headerMeta: { flexDirection: 'row', gap: 4 },
  headerTargets: { alignItems: 'flex-end' },
  body: { paddingHorizontal: 16, paddingBottom: 16, gap: spacing.lg },

  name: { ...type.titleMedium, color: colors.onSurface },
  muscle: { ...type.labelSmall, color: colors.onSurfaceVariant },
  kneeFlag: { ...type.labelSmall, color: colors.tertiary },
  targetSets: { ...type.titleSmall, color: colors.onSurface },
  targetWeight: { ...type.bodySmall, color: colors.onSurfaceVariant },

  pips: { gap: 3, marginLeft: 4 },
  pip: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.outlineVariant,
    backgroundColor: 'transparent',
  },
  pipFilled: { backgroundColor: colors.primary },
  pipCompletedBorder: { borderColor: colors.primary },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sectionLabel: { ...type.labelSmall, color: colors.onSurfaceVariant },
  bodyText: { ...type.bodyMedium, color: colors.onSurface },
  notesText: { ...type.bodyMedium, color: colors.onSurfaceVariant },
  link: { ...type.labelMedium, color: colors.primary },

  spotItToggle: { ...type.labelLarge, color: colors.primary },
  spotIt: {
    gap: 16,
    padding: 12,
    marginTop: 8,
    borderRadius: shape.lg,
    backgroundColor: colors.surfaceContainerLowest,
  },
  spotItTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  spotItText: { flex: 1, gap: 2 },
  cues: { gap: spacing.xs },
  cue: { flexDirection: 'row', gap: 8 },
  cueText: { flex: 1 },
  bullet: { ...type.bodyMedium, color: colors.primary },

  // Sized so the ✓ survives a narrow screen: index, check and remove are fixed,
  // the two steppers flex into what's left. The header spacer must match
  // check + gap + remove or the KG/REPS labels drift off their columns.
  sets: { gap: spacing.sm },
  setHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  setIndexHeader: { width: 14 },
  colHeader: { ...type.labelSmall, color: colors.onSurfaceVariant, flex: 1, textAlign: 'center' },
  actionsHeader: { width: 48 + 6 + 32 },

  setRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // Stands in for the weight Stepper on an unloaded (cardio) movement, so the
  // reps column stays where the KG/REPS header labels expect it.
  noWeight: { flex: 1 },
  setIndex: { ...type.labelLarge, color: colors.onSurfaceVariant, width: 14, textAlign: 'center' },

  check: {
    width: 48,
    height: 48,
    borderWidth: 2,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkOff: { backgroundColor: 'transparent', borderColor: colors.outline },
  checkGlyph: { fontSize: 22, fontWeight: '600', color: colors.outline },
  checkGlyphOn: { color: colors.onPrimary },

  // Deliberately quieter than ✓ — no border, no fill. It has to be findable
  // without competing with the button pressed forty times a session. The empty
  // View standing in for it on a non-removable row keeps the ✓ column aligned.
  remove: { width: 32, height: 48, alignItems: 'center', justifyContent: 'center' },
  removeGlyph: { fontSize: 18, fontWeight: '500', color: colors.onSurfaceVariant },

  addSet: { paddingVertical: 8, paddingLeft: 20 },
  addSetLabel: { ...type.labelLarge, color: colors.primary },

  difficulty: { gap: spacing.sm },

  toggleRow: { flexDirection: 'row', gap: 8 },
  toggle: {
    paddingHorizontal: 16,
    height: 40,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: shape.full,
  },
  toggleOff: { backgroundColor: 'transparent', borderColor: colors.outline },
  toggleOnPrimary: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  toggleOnCaution: {
    backgroundColor: colors.tertiaryContainer,
    borderColor: colors.tertiaryContainer,
  },
  toggleLabel: { ...type.labelLarge },
  toggleFgOff: { color: colors.onSurfaceVariant },
  toggleFgPrimary: { color: colors.onPrimaryContainer },
  toggleFgCaution: { color: colors.onTertiaryContainer },

  notesInput: {
    ...type.bodyMedium,
    minHeight: 64,
    padding: 12,
    textAlignVertical: 'top',
    color: colors.onSurface,
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: shape.md,
  },
}));
