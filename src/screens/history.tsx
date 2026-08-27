import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Dialog } from '@/components/ui/dialog';
import { RackPanel } from '@/components/ui/rack';
import { getPattern } from '@/data';
import { Plan } from '@/schema';
import { WeekDraft, buildLogJson, exerciseKey } from '@/store/log';
import { useStore, useStoreActions } from '@/store/store';

type LoadedWeek = { week: number; plan: Plan | null; draft: WeekDraft | null };

export default function HistoryScreen() {
  const { weeks, plan: activePlan, draft: activeDraft } = useStore();
  const { loadWeek, switchToWeek, deleteWeek } = useStoreActions();
  const reduceMotion = useReducedMotion();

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

  /**
   * The active week comes from the store, the rest from disk.
   *
   * `loaded` is filled by an effect keyed on `[weeks, loadWeek]`, and `weeks` only
   * changes when a week is imported or deleted. So once this tab had been opened,
   * every set logged afterwards was invisible here — the counts stayed frozen at
   * whatever was on disk that first time, for the life of the app. Nothing looked
   * wrong; History simply reported an older number than This Week, quietly.
   *
   * Widening the effect's deps to include the draft would re-read *every* stored
   * week off disk on every stepper tap. Only one week can be live at a time, and
   * the store already holds it in memory, so it is read from there and the others
   * are left alone.
   */
  const shown = loaded.map((w) =>
    activePlan && activeDraft && w.week === activePlan.week
      ? { week: w.week, plan: activePlan, draft: activeDraft }
      : w,
  );

  if (weeks.length === 0) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-2 bg-ground p-8">
        <Text className="text-2xl font-black text-ink">No history yet</Text>
        <Text className="text-center text-sm font-medium text-ink/60">
          Weeks you import will show up here once you&apos;ve trained them.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <Text className="px-4 py-2 text-3xl font-black text-ink">History</Text>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 64, gap: 12 }}>
        {shown.map(({ week, plan, draft }) => {
          const isOpen = open === week;
          const log = plan && draft ? buildLogJson(plan, draft) : null;
          const daysTrained = log?.days.length ?? 0;
          const setsLogged =
            log?.days.reduce(
              (n, d) => n + d.exercises.reduce((m, e) => m + e.setsLogged.length, 0),
              0,
            ) ?? 0;

          return (
            <Animated.View key={week} layout={reduceMotion ? undefined : LinearTransition}>
              <RackPanel className="overflow-hidden" offset={3}>
                <Pressable
                  onPress={() => setOpen(isOpen ? null : week)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen }}
                  className="flex-row items-center gap-3 p-4">
                  <View className="flex-1">
                    <Text className="text-lg font-black text-ink">Week {week}</Text>
                    <Text className="text-[11px] font-bold text-ink/50">
                      {plan ? `${plan.phase} · ` : ''}
                      {daysTrained} of {plan?.days.length ?? daysTrained} days · {setsLogged} set
                      {setsLogged === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <Text className="text-xl font-black text-ink">{isOpen ? '−' : '+'}</Text>
                </Pressable>

                {isOpen && plan ? (
                  <View className="gap-3 px-4 pb-4">
                    {plan.coachNotes ? (
                      <Text className="text-xs font-medium text-ink/60">{plan.coachNotes}</Text>
                    ) : null}

                    {plan.days.map((day) => (
                      <View key={day.dayNumber} className="gap-1">
                        <Text className="text-[10px] font-bold tracking-wider text-ink/50">
                          DAY {day.dayNumber} · {day.label.toUpperCase()}
                        </Text>

                        {day.exercises.map((exercise, i) => {
                          const d = draft?.exercises[exerciseKey(day.dayNumber, i)];
                          const sets = d?.sets ?? [];
                          const name = getPattern(exercise.patternId)?.name ?? exercise.patternId;

                          return (
                            <View key={i} className="flex-row items-center gap-2">
                              <Text className="flex-1 text-sm font-medium text-ink" numberOfLines={1}>
                                {name}
                              </Text>
                              <Text
                                className={`text-xs font-bold ${
                                  sets.length ? 'text-ink' : 'text-ink/40'
                                }`}>
                                {sets.length
                                  ? sets.map((s) => `${s.weightKg}×${s.reps}`).join('  ')
                                  : 'not logged'}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    ))}

                    <View className="mt-1 flex-row gap-2">
                      <Pressable
                        onPress={() => void switchToWeek(week)}
                        accessibilityRole="button"
                        className="min-h-11 flex-1 items-center justify-center rounded-control border-[3px] border-ink bg-chip py-2.5">
                        <Text className="text-xs font-black tracking-wide text-ink">
                          MAKE ACTIVE
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => setPendingDelete({ week, sets: setsLogged })}
                        accessibilityRole="button"
                        className="min-h-11 flex-1 items-center justify-center rounded-control border-[3px] border-ink bg-surface py-2.5">
                        <Text className="text-xs font-black tracking-wide text-action">DELETE</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </RackPanel>
            </Animated.View>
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
              if (pendingDelete) void deleteWeek(pendingDelete.week);
              setOpen(null);
              setPendingDelete(null);
            },
          },
        ]}
      />
    </SafeAreaView>
  );
}
