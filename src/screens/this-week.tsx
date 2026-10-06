import { useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DaySelector } from '@/components/day-selector';
import { ExerciseSheet } from '@/components/exercise-sheet';
import { RackPanel } from '@/components/ui/rack';
import { ColourwayToggle } from '@/components/ui/colourway-toggle';
import { Dialog, DialogOption } from '@/components/ui/dialog';
import { getPattern } from '@/data';
import { copyLogToClipboard, shareLog } from '@/lib/export';
import type { Plan } from '@/schema';
import { initialDayNumber } from '@/store/days';
import {
  buildLogJson,
  exerciseKey,
  findMissingDifficulty,
  isDayComplete,
  isExerciseComplete,
  type WeekDraft,
} from '@/store/log';
import { useStore } from '@/store/store';
import { useServerStatus } from '@/sync/server-sync';

export default function ThisWeekScreen() {
  const navigation = useNavigation();
  const { ready, plan, draft } = useStore();
  const server = useServerStatus();

  if (!ready) return <View className="flex-1 bg-ground" />;

  // Nothing on this phone yet, so what to show is whatever the server says.
  if (!plan || !draft) {
    if (server.status === 'error') {
      return (
        <Empty
          title="Can't reach the server"
          body="This phone has no plan saved yet, so it needs the server once. Check the connection and try again."
          action={{ label: 'TRY AGAIN', onPress: server.retry }}
        />
      );
    }
    if (server.status !== 'empty') return <Empty title="Getting your week" body="Reading this week's plan from the server." />;
    return (
      <Empty
        title="No plan yet"
        body="Ask Claude for this week's plan, then bring the JSON in from the Import tab."
        action={{ label: 'GO TO IMPORT', onPress: () => navigation.navigate('Import') }}
      />
    );
  }

  // Split so the day can be seeded by a lazy `useState` initializer, which needs
  // `plan` and `draft` to exist (an effect would trip `react-hooks/set-state-in-effect`,
  // which matters with `reactCompiler` on).
  //
  // Keyed on the week so a different week is a different `Week`: the selected day is
  // seeded once and never recomputed, so without a key an imported next week would
  // show whichever day was last open. Re-importing the same week keeps its identity
  // and so keeps the user's place.
  return <Week key={plan.week} plan={plan} draft={draft} />;
}

function Empty({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <SafeAreaView className="flex-1 items-center justify-center gap-3 bg-ground p-8">
      <Text className="text-center text-2xl font-black text-ink">{title}</Text>
      <Text className="text-center text-sm font-medium text-ink/60">{body}</Text>
      {action ? (
        <Pressable
          onPress={action.onPress}
          className="mt-2 min-h-12 justify-center rounded-control border-[3px] border-ink bg-action px-6 py-2.5">
          <Text className="font-black text-action-ink">{action.label}</Text>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}

function Week({ plan, draft }: { plan: Plan; draft: WeekDraft }) {
  // Seeded once, from the first day not yet complete. Deliberately does not
  // recompute: finishing the day you are looking at must not yank you to the
  // next one mid-interaction.
  const [selectedDay, setSelectedDay] = useState(() => initialDayNumber(plan, draft));

  /** Which exercise the sheet is open on. Null means the sheet is closed. */
  const [openExercise, setOpenExercise] = useState<number | null>(null);

  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const day = useMemo(
    () => plan.days.find((d) => d.dayNumber === selectedDay) ?? null,
    [plan, selectedDay],
  );

  const log = buildLogJson(plan, draft);
  const loggedExercises = log.days.reduce((n, d) => n + d.exercises.length, 0);
  const empty = loggedExercises === 0;
  const missingDifficulty = findMissingDifficulty(plan, draft);
  const blocked = !empty && missingDifficulty.length > 0;
  const dayComplete = isDayComplete(plan, draft, selectedDay);

  // The dialog closes first in both, and the `catch` guarantees it: a throw would
  // otherwise leave the dialog open with no feedback.
  const onCopy = async () => {
    setExporting(false);
    try {
      await copyLogToClipboard(log);
      setCopied(true);
    } catch {
      setFailed(true);
    }
  };

  const onShare = async () => {
    setExporting(false);
    try {
      await shareLog(log);
    } catch {
      setFailed(true);
    }
  };

  const jumpToMissing = () => {
    const first = missingDifficulty[0];
    if (!first) return;
    setExporting(false);
    setSelectedDay(first.dayNumber);
    setOpenExercise(first.exerciseIndex);
  };

  const openAt = (index: number) => {
    setOpenExercise(index);
  };

  /**
   * The export dialog is three dialogs in one component, and this is the one place
   * that decides which: one object per state rather than parallel ternaries.
   */
  const exportDialog = empty
    ? {
        title: 'Nothing logged yet',
        supportingText: 'Log at least one set before exporting this week.',
        action: { label: 'OK', onPress: () => setExporting(false) },
        offerFormats: false,
      }
    : blocked
      ? {
          title: 'Rate how it felt first',
          supportingText:
            `${missingDifficulty.length} exercise${missingDifficulty.length === 1 ? '' : 's'} ` +
            `${missingDifficulty.length === 1 ? 'has' : 'have'} sets logged but no difficulty ` +
            `rating: ${missingDifficulty
              .map((m) => getPattern(m.patternId)?.name ?? m.patternId)
              .join(', ')}. That rating is what next week's plan is built on.`,
          action: { label: 'Take me there', onPress: jumpToMissing },
          offerFormats: false,
        }
      : {
          title: `Export week ${plan.week}`,
          supportingText: `${loggedExercises} exercise${
            loggedExercises === 1 ? '' : 's'
          } across ${log.days.length} day${
            log.days.length === 1 ? '' : 's'
          }. Hand this back to Claude to get next week's plan.`,
          action: { label: 'Cancel', onPress: () => setExporting(false) },
          offerFormats: true,
        };

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <View className="flex-row items-start gap-3 px-4 pb-3 pt-2">
        <View className="flex-1 gap-1">
          <Text className="text-[11px] font-bold tracking-wider text-ink/60">
            WEEK {plan.week} · {plan.phase.toUpperCase()}
          </Text>
          <Text className="text-3xl font-black text-ink">{day?.label ?? `Day ${selectedDay}`}</Text>
          <ColourwayToggle />
        </View>

        <Pressable
          onPress={() => setExporting(true)}
          accessibilityRole="button"
          accessibilityLabel="Export this week's log"
          className="min-h-11 justify-center rounded-control border-[3px] border-ink bg-chip px-4 py-2.5">
          <Text className="text-xs font-black tracking-wide text-ink">EXPORT</Text>
        </Pressable>
      </View>

      <Dialog
        visible={exporting}
        onDismiss={() => setExporting(false)}
        title={exportDialog.title}
        supportingText={exportDialog.supportingText}
        actions={[exportDialog.action]}>
        {exportDialog.offerFormats ? (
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
        ) : null}
      </Dialog>

      <Dialog
        visible={failed}
        onDismiss={() => setFailed(false)}
        title="Couldn't export"
        supportingText="Something went wrong handing the log out. Nothing was lost — it's still on this device, so try again."
        actions={[{ label: 'OK', onPress: () => setFailed(false) }]}
      />

      <Dialog
        visible={copied}
        onDismiss={() => setCopied(false)}
        title="Copied"
        supportingText="Week's log is on the clipboard. Paste it to Claude and ask for next week."
        actions={[{ label: 'Done', onPress: () => setCopied(false) }]}
      />

      <DaySelector plan={plan} draft={draft} selected={selectedDay} onSelect={setSelectedDay} />

      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 }}>
        {dayComplete ? (
          <RackPanel className="bg-state p-4" offset={3}>
            <Text className="font-black text-ink">✓ Day {selectedDay} done — nice.</Text>
          </RackPanel>
        ) : null}

        {/* Plan-level notes (e.g. load-change rationale), shown on every day. */}
        {plan.coachNotes ? (
          <RackPanel className="gap-1 p-4" offset={3}>
            <Text className="text-[11px] font-bold tracking-wider text-ink/50">COACH NOTES</Text>
            <Text className="text-sm font-medium text-ink">{plan.coachNotes}</Text>
          </RackPanel>
        ) : null}

        {/* The day as a list of rows; the card is the sheet. This is the peek behind
            it: where you are, what is left. */}
        {day?.exercises.map((exercise, i) => {
          const d = draft.exercises[exerciseKey(selectedDay, i)];
          const done = d ? isExerciseComplete(exercise, d) : false;
          const setsDone = d?.sets.length ?? 0;

          return (
            <Pressable
              key={`${exercise.patternId}-${i}`}
              onPress={() => openAt(i)}
              accessibilityRole="button"
              accessibilityLabel={`${getPattern(exercise.patternId)?.name ?? exercise.patternId}, ${setsDone} of ${exercise.targetSets} sets${done ? ', done' : ''}`}>
              <RackPanel className="flex-row items-center gap-3 p-3" offset={3}>
                <View
                  className={`h-9 w-9 items-center justify-center rounded-full border-[2.5px] border-ink ${
                    done ? 'bg-state' : 'bg-chip'
                  }`}>
                  <Text className="text-xs font-black text-ink">{done ? '✓' : i + 1}</Text>
                </View>

                <View className="flex-1">
                  <Text className="font-black text-ink" numberOfLines={1}>
                    {getPattern(exercise.patternId)?.name ?? exercise.patternId}
                  </Text>
                  <Text className="text-[11px] font-bold text-ink/50">
                    {setsDone} / {exercise.targetSets} sets · {exercise.targetReps} reps
                    {exercise.targetWeightKg == null ? '' : ` · ${exercise.targetWeightKg} kg`}
                  </Text>
                </View>
              </RackPanel>
            </Pressable>
          );
        })}
      </ScrollView>

      {openExercise != null && day && day.exercises.length > 0 ? (
        <ExerciseSheet
          exercises={day.exercises}
          draft={draft}
          dayNumber={selectedDay}
          index={Math.min(openExercise, day.exercises.length - 1)}
          onIndexChange={setOpenExercise}
          onDismiss={() => setOpenExercise(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}
