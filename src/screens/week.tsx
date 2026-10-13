import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Phase } from '@/api/schema';
import { Dialog, DialogOption } from '@/components/ui/dialog';
import { DayStrip } from '@/components/week/day-strip';
import { ExerciseRow } from '@/components/week/exercise-row';
import { PlanAction, StartWeekCard } from '@/components/week/plan-cards';
import { PlanningLine } from '@/components/week/planning-line';
import { WeekMenu, type MenuItem } from '@/components/week/week-menu';
import type { Plan } from '@/schema';
import { dayItems, type WeekDraft } from '@/store/log';
import { dayTint, dayTitle } from '@/store/logging';
import { weekKind } from '@/store/history';
import { entriesFrom } from '@/store/planning';
import { useStore, useStoreActions } from '@/store/store';
import {
  canReplan,
  dayStats,
  dayStatus,
  endDayText,
  exerciseRow,
  hasSets,
  initialDayNumber,
  missingFeel,
  resumeTarget,
  strip,
  unplannedDay,
  weekDone,
  type ServerDay,
} from '@/store/week';
import { useJobOutcome, usePlanning, useStartPlanning } from '@/sync/planning';
import {
  retrySends,
  useDayCompleted,
  useIsServerWeek,
  useSendFailure,
  useSendLock,
  useServerDays,
  useServerStatus,
} from '@/sync/server-sync';
import { TintScope, useLook } from '@/theme/look';

export default function WeekScreen() {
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
        body="Ask Claude for this week's plan, then bring the JSON in with Paste a plan."
        action={{ label: 'PASTE A PLAN', onPress: () => navigation.navigate('PasteAPlan') }}
      />
    );
  }

  // Keyed on the week so a different week is a different `Week`: the selected day is
  // seeded once and never recomputed, so without a key an imported next week would
  // show whichever day was last open. Re-importing the same week keeps its identity
  // and so keeps the user's place.
  return <Week key={plan.week} plan={plan} draft={draft} />;
}

// TODO(redesign phase 8): first run replaces these.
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
  // Seeded once, from the first day not yet done. Deliberately does not recompute:
  // finishing the day you are looking at must not yank you to the next one.
  const [selected, setSelected] = useState(() => initialDayNumber(plan, draft));
  const server = useServerDays(plan.week);
  const day = plan.days.find((d) => d.dayNumber === selected);

  return (
    // Day colour draws the screen in the selected day's colours.
    <TintScope tint={day ? dayTint(day) : unplannedDay(selected, server).tint}>
      <WeekDay plan={plan} draft={draft} server={server} selected={selected} onSelect={setSelected} />
    </TintScope>
  );
}

/**
 * The week's strip, then the selected day: its rows, what is missing, and Resume
 * (or Complete, once every exercise is done) pinned below. The rules for what each
 * part says live in `src/store/week.ts`.
 */
function WeekDay({
  plan,
  draft,
  server,
  selected,
  onSelect,
}: {
  plan: Plan;
  draft: WeekDraft;
  server: ServerDay[] | undefined;
  selected: number;
  onSelect: (dayNumber: number) => void;
}) {
  const navigation = useNavigation();
  const { tokens, color, font } = useLook();
  const failure = useSendFailure(plan.week, selected);
  const completed = useDayCompleted(plan.week, selected);
  const lock = useSendLock(plan.week, selected);
  const { completeDay } = useStoreActions();
  const { completed: finished } = useStore();
  const [asking, setAsking] = useState(false);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<'replan' | 'week' | null>(null);
  const serverWeek = useIsServerWeek(plan.week);
  const { entries } = usePlanning();
  const starter = useStartPlanning();
  const job = useJobOutcome(plan.week, selected);
  const next = useJobOutcome(plan.week + 1, 1);

  const day = plan.days.find((d) => d.dayNumber === selected);
  const items = day ? dayItems(day, draft) : [];
  const unplanned = day ? null : unplannedDay(selected, server);
  const open = (exerciseIndex: number) => navigation.navigate('Logging', { day: selected, exerciseIndex });
  const missing = day ? missingFeel(plan, draft, selected) : null;
  const resume = day ? resumeTarget(day, draft) : null;
  // A day with a set in can be completed; only an unfinished one asks first.
  const canComplete = day != null && !completed && hasSets(day, draft);
  const complete = () => {
    setAsking(false);
    lock.start();
    completeDay(selected);
  };
  const running = job.entry != null && job.outcome.kind === 'running';
  const nextRunning = next.entry != null && next.outcome.kind === 'running';
  const lines = serverWeek ? entriesFrom(entries, plan.week) : [];
  const canStartWeek = serverWeek && !nextRunning;
  const steps = (week: number, d: number) => navigation.navigate('Planning', { week, day: d });
  // Once the server has the job, the steps are the place to be.
  const begin = async (week: number, d: number, phase?: Phase) => {
    setConfirm(null);
    if (await starter.run(week, d, phase)) steps(week, d);
  };
  const serverDay = server?.find((d) => d.day === selected);
  const fromMenu = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };
  const menuItems: MenuItem[] = [
    ...(day
      ? [{ label: 'Add an off-plan exercise', onPress: fromMenu(() => navigation.navigate('OffPlan', { day: selected })) }]
      : []),
    ...(serverWeek && !running && canReplan(day, draft, serverDay)
      ? [{ label: `Re-plan Day ${selected}`, onPress: fromMenu(() => setConfirm('replan')) }]
      : []),
    ...(canStartWeek
      ? [{ label: `Start Week ${plan.week + 1} now`, onPress: fromMenu(() => setConfirm('week')) }]
      : []),
  ];
  const card = { borderRadius: tokens.r, boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined };
  const headRule = tokens.headRule ? { borderBottomWidth: tokens.headRule, borderColor: color('ink') } : {};

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 20 }}>
        <View style={{ minHeight: 52, ...headRule }} className="flex-row items-center justify-between">
          <View style={{ gap: 10 }} className="flex-row items-baseline">
            <Text
              accessibilityRole="header"
              style={{
                ...font('text', tokens.titleFw, tokens.titleW),
                fontSize: tokens.titleFs,
                lineHeight: tokens.titleFs * 1.1,
                letterSpacing: -0.01 * tokens.titleFs,
                color: color('ink'),
              }}>
              Week {plan.week}
            </Text>
            {weekKind(plan.phase) ? (
              <Text style={{ ...font('text', 600), fontSize: 17, color: color(tokens.phaseCol) }}>{weekKind(plan.phase)}</Text>
            ) : null}
          </View>
          {menuItems.length > 0 ? (
            <Pressable
              onPress={() => setMenu(true)}
              accessibilityRole="button"
              accessibilityLabel="More"
              style={{ width: 48, height: 48 }}
              className="items-center justify-center">
              <Text style={{ ...font('text', 400), fontSize: 22, color: color('inkMuted') }}>⋯</Text>
            </Pressable>
          ) : null}
        </View>

        <DayStrip tiles={strip(plan, draft, server)} selected={selected} onSelect={onSelect} />

        {lines.map((l) => (
          <PlanningLine key={`${l.week}:${l.day}`} week={l.week} day={l.day} />
        ))}

        {canStartWeek && weekDone(plan.week, server, finished) ? (
          <StartWeekCard week={plan.week} onStart={() => setConfirm('week')} />
        ) : null}

        <View style={{ marginTop: 22, gap: 12 }} className="flex-row items-baseline justify-between">
          <Text
            accessibilityRole="header"
            style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 24, color: color(tokens.dayCol) }}
            className="flex-shrink">
            {day ? dayTitle(day) : unplanned?.title}
          </Text>
          <Text numberOfLines={1} style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>
            {day ? dayStatus(dayStats(day, draft)) : unplanned?.status}
          </Text>
        </View>

        {missing ? (
          <Pressable
            onPress={() => open(missing.exerciseIndex)}
            accessibilityRole="button"
            style={{ ...card, marginTop: 12, paddingVertical: 12, paddingHorizontal: 14, gap: 4, backgroundColor: color('surface') }}>
            <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 21, color: color('ink') }}>{missing.text}</Text>
            <Text style={{ ...font('text', 700), fontSize: 15, color: color(tokens.sigText) }}>{missing.cta} ›</Text>
          </Pressable>
        ) : null}

        {day ? (
          <View
            style={{
              marginTop: 10,
              borderRadius: tokens.rL,
              paddingVertical: tokens.listPad[0],
              paddingHorizontal: tokens.listPad[1],
              backgroundColor: color(tokens.listBg),
              borderTopWidth: tokens.headRule,
              borderColor: color('ink'),
            }}>
            {items.map((item) => {
              const row = exerciseRow(selected, item, items, draft);
              return (
                <ExerciseRow
                  key={`${item.exercise.patternId}-${item.ref}`}
                  patternId={item.exercise.patternId}
                  row={row}
                  onPress={() => open(row.opens)}
                />
              );
            })}
          </View>
        ) : (
          <View style={{ ...card, borderRadius: tokens.rL, marginTop: 14, paddingVertical: 20, paddingHorizontal: 18, gap: 12, backgroundColor: color(tokens.planBg) }}>
            <Text style={{ ...font('text', 400), fontSize: 16, lineHeight: 24, color: color('ink') }}>
              {unplanned?.text}
            </Text>
            {serverWeek && unplanned ? (
              <PlanAction
                state={unplanned.state}
                running={running}
                onPlan={() => begin(plan.week, selected)}
                onSteps={() => steps(plan.week, selected)}
              />
            ) : null}
          </View>
        )}

        {day ? (
          <Pressable
            onPress={() => navigation.navigate('OffPlan', { day: selected })}
            accessibilityRole="button"
            style={{ height: 48, marginTop: 8, paddingHorizontal: 4 }}
            className="self-start justify-center">
            <Text style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>+ Add off-plan</Text>
          </Pressable>
        ) : null}

        {day && completed && (failure || (lock.sending && !lock.locked)) ? (
          <View style={{ marginTop: 6, gap: 10 }} className="flex-row items-start">
            <View
              style={{
                width: 8,
                height: 8,
                marginTop: 6,
                borderRadius: 4,
                boxShadow: `inset 0 0 0 1.5px ${color(failure === 'failed' ? 'changed' : 'inkMuted')}`,
              }}
            />
            <Text
              style={{ ...font('text', 400), fontSize: 14, lineHeight: 20, color: color(failure === 'failed' ? 'changed' : 'inkMuted') }}
              className="flex-1">
              {failure === 'failed'
                ? `Couldn't send Day ${selected}'s sets. Trying again on its own.`
                : failure === 'offline'
                  ? `Day ${selected}'s sets are saved on this phone. They'll send on their own when there's signal.`
                  : `Sending Day ${selected}'s sets…`}
            </Text>
            {failure === 'failed' ? (
              <Pressable
                onPress={() => retrySends()}
                accessibilityRole="button"
                style={{ height: 32, marginTop: -6, paddingHorizontal: 4 }}
                className="justify-center">
                <Text style={{ ...font('text', 700), fontSize: 14, color: color('ink') }}>Retry</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {canComplete && resume ? (
          <Pressable
            onPress={() => setAsking(true)}
            accessibilityRole="button"
            style={{ height: 48, marginTop: 6, paddingHorizontal: 4 }}
            className="self-start justify-center">
            <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted') }}>{`End Day ${selected} here`}</Text>
          </Pressable>
        ) : null}

        {plan.coachNotes ? (
          <Text style={{ ...font('text', 400), marginTop: 14, fontSize: 15, lineHeight: 22, color: color('note') }}>
            <Text style={font('text', 700)}>Coach: </Text>
            {plan.coachNotes}
          </Text>
        ) : null}
      </ScrollView>

      {canComplete && !resume ? (
        <View style={{ paddingTop: 10, paddingHorizontal: 16, paddingBottom: 12 }}>
          <Pressable
            onPress={complete}
            accessibilityRole="button"
            style={{ height: 64, borderRadius: tokens.rBtn, paddingHorizontal: 20, backgroundColor: color('action') }}
            className="items-center justify-center">
            <Text style={{ ...font('text', tokens.logFw, tokens.logW), fontSize: 19, color: color('actionInk') }}>
              {`Complete Day ${selected}`}
            </Text>
          </Pressable>
        </View>
      ) : resume ? (
        <View style={{ paddingTop: 10, paddingHorizontal: 16, paddingBottom: 12 }}>
          <Pressable
            onPress={() => open(resume.exerciseIndex)}
            accessibilityRole="button"
            accessibilityLabel={`Resume ${resume.name}, set ${resume.set}`}
            style={{ height: 64, borderRadius: tokens.rBtn, paddingHorizontal: 20, gap: 12, backgroundColor: color('action') }}
            className="flex-row items-center justify-between">
            <Text
              numberOfLines={1}
              style={{ ...font('text', tokens.logFw, tokens.logW), fontSize: 19, color: color('actionInk') }}
              className="flex-shrink">
              {resume.name}
            </Text>
            <Text style={{ ...font('num', tokens.logFw, tokens.logW), fontSize: 19, color: color('actionInk') }}>
              set {resume.set} ›
            </Text>
          </Pressable>
        </View>
      ) : null}

      {day ? (
        <Dialog
          visible={asking}
          title={`End Day ${selected} here?`}
          supportingText={endDayText(plan, draft, day)}
          actions={[
            { label: 'Keep going', onPress: () => setAsking(false) },
            { label: 'End day and send', onPress: complete, tone: 'action' },
          ]}
          onDismiss={() => setAsking(false)}
        />
      ) : null}

      <WeekMenu visible={menu} title={`Week ${plan.week}`} items={menuItems} onClose={() => setMenu(false)} />
      <Dialog
        visible={confirm === 'replan'}
        title={`Plan Day ${selected} again from scratch?`}
        supportingText="The coach replaces today's plan."
        actions={[
          { label: 'Keep it', onPress: () => setConfirm(null) },
          { label: 'Plan again', onPress: () => begin(plan.week, selected), tone: 'action' },
        ]}
        onDismiss={() => setConfirm(null)}
      />
      <Dialog
        visible={confirm === 'week'}
        title={`Start Week ${plan.week + 1}?`}
        supportingText={`Its Day 1 is planned now. Days of Week ${plan.week} not trained stay in History as not logged.`}
        actions={[{ label: 'Not now', onPress: () => setConfirm(null) }]}
        onDismiss={() => setConfirm(null)}>
        <DialogOption
          label="Normal week"
          description="Loads go up where you've earned it."
          onPress={() => begin(plan.week + 1, 1, 'build')}
        />
        <DialogOption
          label="Lighter week"
          description="For pain or real soreness, not a missed day. Lighter loads, 12-15 reps."
          onPress={() => begin(plan.week + 1, 1, 'ease')}
        />
      </Dialog>
      {starter.dialog}

      {lock.locked ? (
        <View
          onStartShouldSetResponder={() => true}
          accessibilityViewIsModal
          style={[StyleSheet.absoluteFill, { backgroundColor: color(tokens.scrim) }]}
          className="items-center justify-center">
          <View style={{ borderRadius: tokens.r, paddingVertical: 14, paddingHorizontal: 22, backgroundColor: color('surface') }}>
            <Text style={{ ...font('text', 600), fontSize: 17, color: color('ink') }}>{`Sending Day ${selected}…`}</Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
