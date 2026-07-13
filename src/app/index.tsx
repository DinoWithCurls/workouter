import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DaySelector } from '@/components/day-selector';
import { ExerciseCard } from '@/components/exercise-card';
import { Dialog, DialogOption } from '@/components/ui/dialog';
import { copyLogToClipboard, shareLog } from '@/lib/export';
import { initialDayNumber, isRestDay } from '@/store/days';
import { buildLogJson, emptyExerciseDraft, exerciseKey, isDayComplete } from '@/store/log';
import { useStore } from '@/store/store';
import { useTheme } from '@/theme/use-theme';

export default function ThisWeekScreen() {
  const { colors, spacing, type } = useTheme();
  const router = useRouter();
  const { ready, plan, draft, logSet, updateSet, removeSet, updateExercise } = useStore();

  const [selectedDay, setSelectedDay] = useState(() => initialDayNumber());
  const [expanded, setExpanded] = useState<number | null>(0);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  const day = useMemo(
    () => plan?.days.find((d) => d.dayNumber === selectedDay) ?? null,
    [plan, selectedDay],
  );

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  if (!plan || !draft) {
    return (
      <SafeAreaView style={[styles.screen, styles.empty, { backgroundColor: colors.background }]}>
        <Text style={[type.headlineSmall, { color: colors.onSurface, textAlign: 'center' }]}>
          No plan yet
        </Text>
        <Text style={[type.bodyMedium, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
          Ask Claude for this week&apos;s plan, then bring the JSON in from the Import tab.
        </Text>
        <Pressable
          onPress={() => router.push('/import')}
          style={[styles.cta, { backgroundColor: colors.primary }]}>
          <Text style={[type.labelLarge, { color: colors.onPrimary }]}>Go to Import</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const log = buildLogJson(plan, draft);
  const loggedExercises = log.days.reduce((n, d) => n + d.exercises.length, 0);
  const empty = loggedExercises === 0;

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

  const restToday = isRestDay();
  const dayComplete = isDayComplete(plan, draft, selectedDay);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>
            WEEK {plan.week} · {plan.phase.toUpperCase()}
            {restToday ? ' · REST DAY' : ''}
          </Text>
          <Text style={[type.headlineSmall, { color: colors.onSurface }]}>
            {day?.label ?? `Day ${selectedDay}`}
          </Text>
        </View>

        <Pressable
          onPress={() => setExporting(true)}
          style={[styles.exportButton, { backgroundColor: colors.secondaryContainer }]}
          accessibilityLabel="Export this week's log">
          <Text style={[type.labelLarge, { color: colors.onSecondaryContainer }]}>Export</Text>
        </Pressable>
      </View>

      <Dialog
        visible={exporting}
        onDismiss={() => setExporting(false)}
        title={empty ? 'Nothing logged yet' : `Export week ${plan.week}`}
        supportingText={
          empty
            ? 'Log at least one set before exporting this week.'
            : `${loggedExercises} exercise${loggedExercises === 1 ? '' : 's'} across ${log.days.length} day${
                log.days.length === 1 ? '' : 's'
              }. Hand this back to Claude to get next week's plan.`
        }
        actions={empty ? [{ label: 'OK', onPress: () => setExporting(false) }] : [{ label: 'Cancel', onPress: () => setExporting(false) }]}>
        {empty ? null : (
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

      <DaySelector plan={plan} draft={draft} selected={selectedDay} onSelect={setSelectedDay} />

      <ScrollView
        contentContainerStyle={[styles.list, { gap: spacing.md, paddingBottom: spacing.xxl * 2 }]}
        keyboardShouldPersistTaps="handled">
        {dayComplete ? (
          <View style={[styles.banner, { backgroundColor: colors.primaryContainer }]}>
            <Text style={[type.labelLarge, { color: colors.onPrimaryContainer }]}>
              ✓ Day {selectedDay} done — nice.
            </Text>
          </View>
        ) : null}

        {plan.coachNotes && selectedDay === 1 ? (
          <View style={[styles.banner, { backgroundColor: colors.surfaceContainerLow }]}>
            <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>COACH NOTES</Text>
            <Text style={[type.bodyMedium, { color: colors.onSurface }]}>{plan.coachNotes}</Text>
          </View>
        ) : null}

        {day?.exercises.map((exercise, i) => (
          <ExerciseCard
            key={`${exercise.patternId}-${i}`}
            exercise={exercise}
            draft={draft.exercises[exerciseKey(selectedDay, i)] ?? emptyExerciseDraft()}
            expanded={expanded === i}
            onToggleExpand={() => setExpanded(expanded === i ? null : i)}
            onLogSet={(set) => logSet(selectedDay, i, set)}
            onUpdateSet={(setIndex, set) => updateSet(selectedDay, i, setIndex, set)}
            onRemoveSet={(setIndex) => removeSet(selectedDay, i, setIndex)}
            onPatch={(patch) => updateExercise(selectedDay, i, patch)}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  cta: {
    paddingHorizontal: 24,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    marginTop: 8,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  exportButton: { paddingHorizontal: 20, height: 44, borderRadius: 22, justifyContent: 'center' },

  list: { padding: 16 },
  banner: { padding: 16, borderRadius: 16, gap: 4 },
});
