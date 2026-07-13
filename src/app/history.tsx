import React, { useEffect, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Dialog } from '@/components/ui/dialog';
import { getPattern } from '@/data/movement-library';
import { Plan } from '@/schema';
import { WeekDraft, buildLogJson, exerciseKey } from '@/store/log';
import { useStore } from '@/store/store';
import { useTheme } from '@/theme/use-theme';

type LoadedWeek = { week: number; plan: Plan | null; draft: WeekDraft | null };

export default function HistoryScreen() {
  const { colors, shape, spacing, type } = useTheme();
  const { weeks, loadWeek, switchToWeek, deleteWeek } = useStore();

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
      <SafeAreaView style={[styles.screen, styles.empty, { backgroundColor: colors.background }]}>
        <Text style={[type.headlineSmall, { color: colors.onSurface }]}>No history yet</Text>
        <Text style={[type.bodyMedium, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
          Weeks you import will show up here once you&apos;ve trained them.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <Text style={[type.headlineSmall, styles.title, { color: colors.onSurface }]}>History</Text>

      <ScrollView contentContainerStyle={[styles.list, { gap: spacing.md }]}>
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
            <View
              key={week}
              style={[
                styles.card,
                { backgroundColor: colors.surfaceContainer, borderRadius: shape.xl },
              ]}>
              <Pressable
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setOpen(isOpen ? null : week);
                }}
                style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[type.titleMedium, { color: colors.onSurface }]}>Week {week}</Text>
                  <Text style={[type.bodySmall, { color: colors.onSurfaceVariant }]}>
                    {plan ? `${plan.phase} · ` : ''}
                    {daysTrained} of 5 days · {setsLogged} set{setsLogged === 1 ? '' : 's'}
                  </Text>
                </View>
                <Text style={[type.labelLarge, { color: colors.onSurfaceVariant }]}>
                  {isOpen ? '−' : '+'}
                </Text>
              </Pressable>

              {isOpen && plan ? (
                <View style={[styles.cardBody, { gap: spacing.md }]}>
                  {plan.coachNotes ? (
                    <Text style={[type.bodySmall, { color: colors.onSurfaceVariant }]}>
                      {plan.coachNotes}
                    </Text>
                  ) : null}

                  {plan.days.map((day) => (
                    <View key={day.dayNumber} style={{ gap: 4 }}>
                      <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>
                        DAY {day.dayNumber} · {day.label.toUpperCase()}
                      </Text>

                      {day.exercises.map((exercise, i) => {
                        const d = draft?.exercises[exerciseKey(day.dayNumber, i)];
                        const sets = d?.sets ?? [];
                        const name = getPattern(exercise.patternId)?.name ?? exercise.patternId;

                        return (
                          <View key={i} style={styles.row}>
                            <Text
                              style={[type.bodyMedium, { color: colors.onSurface, flex: 1 }]}
                              numberOfLines={1}>
                              {name}
                            </Text>
                            <Text
                              style={[
                                type.bodySmall,
                                {
                                  color: sets.length ? colors.primary : colors.onSurfaceVariant,
                                },
                              ]}>
                              {sets.length
                                ? sets.map((s) => `${s.weightKg}×${s.reps}`).join('  ')
                                : 'not logged'}
                            </Text>
                            {d?.kneePain ? (
                              <Text style={[type.labelSmall, { color: colors.tertiary }]}>knee</Text>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  ))}

                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => switchToWeek(week)}
                      style={[
                        styles.action,
                        { borderColor: colors.outline, borderRadius: shape.full },
                      ]}>
                      <Text style={[type.labelLarge, { color: colors.primary }]}>
                        Make active
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setPendingDelete({ week, sets: setsLogged })}
                      style={[
                        styles.action,
                        { borderColor: colors.error, borderRadius: shape.full },
                      ]}>
                      <Text style={[type.labelLarge, { color: colors.error }]}>Delete</Text>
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

const styles = StyleSheet.create({
  screen: { flex: 1 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 32 },
  title: { paddingHorizontal: 16, paddingVertical: 8 },
  list: { padding: 16, paddingBottom: 64 },

  card: { overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  cardBody: { paddingHorizontal: 16, paddingBottom: 16 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  action: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
