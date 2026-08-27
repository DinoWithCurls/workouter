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

export default function ThisWeekScreen() {
  const navigation = useNavigation();
  const { ready, plan, draft } = useStore();

  if (!ready) return <View className="flex-1 bg-ground" />;

  if (!plan || !draft) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-3 bg-ground p-8">
        <Text className="text-center text-2xl font-black text-ink">No plan yet</Text>
        <Text className="text-center text-sm font-medium text-ink/60">
          Ask Claude for this week&apos;s plan, then bring the JSON in from the Import tab.
        </Text>
        <Pressable
          onPress={() => navigation.navigate('Import')}
          className="mt-2 min-h-12 justify-center rounded-control border-[3px] border-ink bg-action px-6 py-2.5">
          <Text className="font-black text-action-ink">GO TO IMPORT</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // Split so the day can be seeded with a lazy `useState` initializer below,
  // which needs `plan` and `draft` to exist. Doing it in an effect instead was
  // the `react-hooks/set-state-in-effect` error that fails `npm run lint` — and
  // with `reactCompiler` on, that rule is not a style preference.
  //
  // **Keyed on the week, so a different week is a different `Week`.** The selected
  // day is seeded once and deliberately never recomputed — finishing the day you
  // are looking at must not yank you to the next one. But without a key, "once"
  // meant once per *app launch*: importing next week's plan swapped `plan`
  // underneath a component that never remounted, so the header read the new week
  // while the screen still showed whichever day you were last on. The README's
  // headline behaviour — opens on the first session you haven't finished — was
  // false after every import until the app was killed.
  //
  // Re-importing the *same* week keeps its identity and so keeps your place, which
  // is what you want when the correction is a typo in one load.
  return <Week key={plan.week} plan={plan} draft={draft} />;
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

  // The dialog closes first in both, and the `catch` is what guarantees it: a
  // throw used to leave the export dialog open with no feedback at all, which
  // reads as the button having done nothing.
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
   * The export dialog is three dialogs wearing one component, and this is the one
   * place that decides which.
   *
   * It used to be decided three times over — a nested ternary in `title`, the same
   * shape again in `supportingText`, and a third in `actions` — so reading any one
   * of them told you nothing about the other two, and adding a fourth state meant
   * finding all three. One object per state instead: the branch happens once and
   * each case can be read as a whole.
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

        {/* Every day, not just day 1. coachNotes is plan-level and the coach is
            told to put load-change rationale in it; days 2-5 used to discard it. */}
        {plan.coachNotes ? (
          <RackPanel className="gap-1 p-4" offset={3}>
            <Text className="text-[11px] font-bold tracking-wider text-ink/50">COACH NOTES</Text>
            <Text className="text-sm font-medium text-ink">{plan.coachNotes}</Text>
          </RackPanel>
        ) : null}

        {/* The day as a list of *rows*, not cards — the card is the sheet now.
            This is the peek behind it: where you are, what is left. */}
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
