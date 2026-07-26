import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DaySelector } from '@/components/day-selector';
import { ExerciseCard } from '@/components/exercise-card';
import { ColourwayToggle } from '@/components/ui/colourway-toggle';
import { Dialog, DialogOption } from '@/components/ui/dialog';
import { getPattern } from '@/data/movement-library';
import { copyLogToClipboard, shareLog } from '@/lib/export';
import { initialDayNumber } from '@/store/days';
import { buildLogJson, exerciseKey, findMissingDifficulty, isDayComplete, NO_DRAFT } from '@/store/log';
import { useStore } from '@/store/store';
import { makeStyles } from '@/theme/use-theme';

export default function ThisWeekScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { ready, plan, draft } = useStore();

  // Seeded once, the first time the plan/draft are available, from the first
  // day not yet complete — not a calendar lookup, since day count and shape
  // are the Coach's call now. Deliberately does not recompute afterward:
  // completing the day you're viewing shouldn't yank you to the next one
  // mid-interaction, same as the old calendar-seeded-once behavior.
  const [selectedDayOverride, setSelectedDayOverride] = useState<number | null>(null);
  useEffect(() => {
    if (selectedDayOverride === null && plan && draft) {
      setSelectedDayOverride(initialDayNumber(plan, draft));
    }
  }, [plan, draft, selectedDayOverride]);
  const selectedDay = selectedDayOverride ?? 1;
  const [expanded, setExpanded] = useState<number | null>(0);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  // One stable handler the cards call with their own index, rather than a fresh
  // closure per card per render — which would defeat their memo.
  const toggleExpand = useCallback(
    (index: number) => setExpanded((cur) => (cur === index ? null : index)),
    [],
  );

  const day = useMemo(
    () => plan?.days.find((d) => d.dayNumber === selectedDay) ?? null,
    [plan, selectedDay],
  );

  if (!ready) return <View style={styles.screen} />;

  if (!plan || !draft) {
    return (
      <SafeAreaView style={[styles.screen, styles.empty]}>
        <Text style={styles.emptyTitle}>No plan yet</Text>
        <Text style={styles.emptyBody}>
          Ask Claude for this week&apos;s plan, then bring the JSON in from the Import tab.
        </Text>
        <Pressable onPress={() => router.push('/import')} style={styles.cta}>
          <Text style={styles.ctaLabel}>Go to Import</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const log = buildLogJson(plan, draft);
  const loggedExercises = log.days.reduce((n, d) => n + d.exercises.length, 0);
  const empty = loggedExercises === 0;
  const missingDifficulty = findMissingDifficulty(plan, draft);
  const blocked = !empty && missingDifficulty.length > 0;

  const onCopy = async () => {
    await copyLogToClipboard(log);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setExporting(false);
    setCopied(true);
  };

  const onShare = async () => {
    setExporting(false);
    await shareLog(log);
  };

  const jumpToMissing = () => {
    const first = missingDifficulty[0];
    if (!first) return;
    setExporting(false);
    setSelectedDayOverride(first.dayNumber);
    setExpanded(first.exerciseIndex);
  };

  const dayComplete = isDayComplete(plan, draft, selectedDay);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>
            WEEK {plan.week} · {plan.phase.toUpperCase()}
          </Text>
          <Text style={styles.title}>{day?.label ?? `Day ${selectedDay}`}</Text>
          <ColourwayToggle />
        </View>

        <Pressable
          onPress={() => setExporting(true)}
          style={styles.exportButton}
          accessibilityRole="button"
          accessibilityLabel="Export this week's log">
          <Text style={styles.exportLabel}>Export</Text>
        </Pressable>
      </View>

      <Dialog
        visible={exporting}
        onDismiss={() => setExporting(false)}
        title={
          empty
            ? 'Nothing logged yet'
            : blocked
              ? 'Rate how it felt first'
              : `Export week ${plan.week}`
        }
        supportingText={
          empty
            ? 'Log at least one set before exporting this week.'
            : blocked
              ? `${missingDifficulty.length} exercise${missingDifficulty.length === 1 ? '' : 's'} ${
                  missingDifficulty.length === 1 ? 'has' : 'have'
                } sets logged but no difficulty rating: ${missingDifficulty
                  .map((m) => getPattern(m.patternId)?.name ?? m.patternId)
                  .join(', ')}. That rating is what next week's plan is built on.`
              : `${loggedExercises} exercise${loggedExercises === 1 ? '' : 's'} across ${log.days.length} day${
                  log.days.length === 1 ? '' : 's'
                }. Hand this back to Claude to get next week's plan.`
        }
        actions={[
          empty
            ? { label: 'OK', onPress: () => setExporting(false) }
            : blocked
              ? { label: 'Take me there', onPress: jumpToMissing }
              : { label: 'Cancel', onPress: () => setExporting(false) },
        ]}>
        {empty || blocked ? null : (
          <>
            <DialogOption
              label="Copy JSON"
              description="Straight to the clipboard, ready to paste into Claude"
              onPress={onCopy}
            />
            <DialogOption
              label="Share file"
              description={`workout-log-week-${plan.week}.json`}
              onPress={onShare}
            />
          </>
        )}
      </Dialog>

      <Dialog
        visible={copied}
        onDismiss={() => setCopied(false)}
        title="Copied"
        supportingText="Week's log is on the clipboard. Paste it to Claude and ask for next week."
        actions={[{ label: 'Done', onPress: () => setCopied(false) }]}
      />

      <DaySelector
        plan={plan}
        draft={draft}
        selected={selectedDay}
        onSelect={setSelectedDayOverride}
      />

      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {dayComplete ? (
            <View style={styles.doneBanner}>
              <Text style={styles.doneBannerText}>✓ Day {selectedDay} done — nice.</Text>
            </View>
          ) : null}

          {/* Every day, not just day 1. coachNotes is plan-level, and the coach is
              told to put knee cautions and load-change rationale in it — on days
              2-5 the app used to discard all of it. */}
          {plan.coachNotes ? (
            <View style={styles.notesBanner}>
              <Text style={styles.notesLabel}>COACH NOTES</Text>
              <Text style={styles.notesBody}>{plan.coachNotes}</Text>
            </View>
          ) : null}

          {day?.exercises.map((exercise, i) => (
            <ExerciseCard
              key={`${exercise.patternId}-${i}`}
              exercise={exercise}
              draft={draft.exercises[exerciseKey(selectedDay, i)] ?? NO_DRAFT}
              dayNumber={selectedDay}
              exerciseIndex={i}
              expanded={expanded === i}
              onToggleExpand={toggleExpand}
            />
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, shape, spacing, type }) => ({
  screen: { flex: 1, backgroundColor: colors.background },

  empty: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  emptyTitle: { ...type.headlineSmall, color: colors.onSurface, textAlign: 'center' },
  emptyBody: { ...type.bodyMedium, color: colors.onSurfaceVariant, textAlign: 'center' },
  cta: {
    paddingHorizontal: 24,
    height: 48,
    borderRadius: shape.full,
    justifyContent: 'center',
    marginTop: 8,
    backgroundColor: colors.primary,
  },
  ctaLabel: { ...type.labelLarge, color: colors.onPrimary },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerText: { flex: 1 },
  eyebrow: { ...type.labelSmall, color: colors.onSurfaceVariant },
  title: { ...type.headlineSmall, color: colors.onSurface },
  exportButton: {
    paddingHorizontal: 20,
    height: 44,
    borderRadius: shape.full,
    justifyContent: 'center',
    backgroundColor: colors.secondaryContainer,
  },
  exportLabel: { ...type.labelLarge, color: colors.onSecondaryContainer },

  list: { padding: 16, gap: spacing.md, paddingBottom: spacing.xxl * 2 },

  doneBanner: { padding: 16, borderRadius: shape.lg, backgroundColor: colors.primaryContainer },
  doneBannerText: { ...type.labelLarge, color: colors.onPrimaryContainer },

  notesBanner: {
    padding: 16,
    borderRadius: shape.lg,
    gap: 4,
    backgroundColor: colors.surfaceContainerLow,
  },
  notesLabel: { ...type.labelSmall, color: colors.onSurfaceVariant },
  notesBody: { ...type.bodyMedium, color: colors.onSurface },
}));
