import React, { useEffect, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Dialog } from '@/components/ui/dialog';
import { getPattern } from '@/data/movement-library';
import { Plan } from '@/schema';
import { WeekDraft, buildLogJson, exerciseKey } from '@/store/log';
import { useStore, useStoreActions } from '@/store/store';
import { makeStyles } from '@/theme/use-theme';

type LoadedWeek = { week: number; plan: Plan | null; draft: WeekDraft | null };

export default function HistoryScreen() {
  const styles = useStyles();
  const { weeks } = useStore();
  const { loadWeek, switchToWeek, deleteWeek } = useStoreActions();

  const [loaded, setLoaded] = useState<LoadedWeek[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ week: number; sets: number } | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const results = await Promise.all(
        [...weeks].sort((a, b) => b - a).map(async (week) => ({ week, ...(await loadWeek(week)) })),
      );
      if (!cancelled) setLoaded(results);
    })();

    return () => {
      cancelled = true;
    };
  }, [weeks, loadWeek]);

  if (weeks.length === 0) {
    return (
      <SafeAreaView style={[styles.screen, styles.empty]}>
        <Text style={styles.emptyTitle}>No history yet</Text>
        <Text style={styles.emptyBody}>
          Weeks you import will show up here once you&apos;ve trained them.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Text style={styles.title}>History</Text>

      <ScrollView contentContainerStyle={styles.list}>
        {loaded.map(({ week, plan, draft }) => {
          const isOpen = open === week;
          const log = plan && draft ? buildLogJson(plan, draft) : null;
          const daysTrained = log?.days.length ?? 0;
          const setsLogged =
            log?.days.reduce(
              (n, d) => n + d.exercises.reduce((m, e) => m + e.setsLogged.length, 0),
              0,
            ) ?? 0;

          return (
            <View key={week} style={styles.card}>
              <Pressable
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setOpen(isOpen ? null : week);
                }}
                accessibilityRole="button"
                style={styles.cardHeader}>
                <View style={styles.cardHeaderText}>
                  <Text style={styles.weekTitle}>Week {week}</Text>
                  <Text style={styles.weekMeta}>
                    {plan ? `${plan.phase} · ` : ''}
                    {daysTrained} of {plan?.days.length ?? daysTrained} days ·{' '}
                    {setsLogged} set{setsLogged === 1 ? '' : 's'}
                  </Text>
                </View>
                <Text style={styles.chevron}>{isOpen ? '−' : '+'}</Text>
              </Pressable>

              {isOpen && plan ? (
                <View style={styles.cardBody}>
                  {plan.coachNotes ? <Text style={styles.coachNotes}>{plan.coachNotes}</Text> : null}

                  {plan.days.map((day) => (
                    <View key={day.dayNumber} style={styles.day}>
                      <Text style={styles.dayLabel}>
                        DAY {day.dayNumber} · {day.label.toUpperCase()}
                      </Text>

                      {day.exercises.map((exercise, i) => {
                        const d = draft?.exercises[exerciseKey(day.dayNumber, i)];
                        const sets = d?.sets ?? [];
                        const name = getPattern(exercise.patternId)?.name ?? exercise.patternId;

                        return (
                          <View key={i} style={styles.row}>
                            <Text style={styles.movementName} numberOfLines={1}>
                              {name}
                            </Text>
                            <Text style={sets.length ? styles.setsLogged : styles.setsMissing}>
                              {sets.length
                                ? sets.map((s) => `${s.weightKg}×${s.reps}`).join('  ')
                                : 'not logged'}
                            </Text>
                            {d?.kneePain ? <Text style={styles.kneeFlag}>knee</Text> : null}
                          </View>
                        );
                      })}
                    </View>
                  ))}

                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => switchToWeek(week)}
                      accessibilityRole="button"
                      style={[styles.action, styles.actionNeutral]}>
                      <Text style={styles.actionLabel}>Make active</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setPendingDelete({ week, sets: setsLogged })}
                      accessibilityRole="button"
                      style={[styles.action, styles.actionDanger]}>
                      <Text style={styles.actionDangerLabel}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      <Dialog
        visible={pendingDelete !== null}
        onDismiss={() => setPendingDelete(null)}
        title={`Delete week ${pendingDelete?.week}?`}
        supportingText={
          pendingDelete && pendingDelete.sets > 0
            ? `This throws away the plan and the ${pendingDelete.sets} set${
                pendingDelete.sets === 1 ? '' : 's'
              } logged against it. It can't be undone.`
            : "This throws away the plan. Nothing was logged against it, so there's nothing else to lose."
        }
        actions={[
          { label: 'Cancel', onPress: () => setPendingDelete(null) },
          {
            label: 'Delete',
            tone: 'destructive',
            onPress: () => {
              if (pendingDelete) deleteWeek(pendingDelete.week);
              setOpen(null);
              setPendingDelete(null);
            },
          },
        ]}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, shape, spacing, type }) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 32 },
  emptyTitle: { ...type.headlineSmall, color: colors.onSurface },
  emptyBody: { ...type.bodyMedium, color: colors.onSurfaceVariant, textAlign: 'center' },

  title: {
    ...type.headlineSmall,
    color: colors.onSurface,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  list: { padding: 16, paddingBottom: 64, gap: spacing.md },

  card: {
    overflow: 'hidden',
    backgroundColor: colors.surfaceContainer,
    borderRadius: shape.xl,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  cardHeaderText: { flex: 1 },
  cardBody: { paddingHorizontal: 16, paddingBottom: 16, gap: spacing.md },

  weekTitle: { ...type.titleMedium, color: colors.onSurface },
  weekMeta: { ...type.bodySmall, color: colors.onSurfaceVariant },
  chevron: { ...type.labelLarge, color: colors.onSurfaceVariant },
  coachNotes: { ...type.bodySmall, color: colors.onSurfaceVariant },

  day: { gap: 4 },
  dayLabel: { ...type.labelSmall, color: colors.onSurfaceVariant },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  movementName: { ...type.bodyMedium, color: colors.onSurface, flex: 1 },
  setsLogged: { ...type.bodySmall, color: colors.primary },
  setsMissing: { ...type.bodySmall, color: colors.onSurfaceVariant },
  kneeFlag: { ...type.labelSmall, color: colors.tertiary },

  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  action: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionNeutral: { borderColor: colors.outline },
  actionDanger: { borderColor: colors.error },
  actionLabel: { ...type.labelLarge, color: colors.primary },
  actionDangerLabel: { ...type.labelLarge, color: colors.error },
}));
