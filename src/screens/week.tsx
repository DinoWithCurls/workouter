import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { REFUSED_BODY, REFUSED_LINE, REFUSED_TITLE, usePhoneRefused } from '@/api/refused';
import type { Phase } from '@/api/schema';
import { BigButton, Button } from '@/components/ui/button';
import { Dialog, DialogOption } from '@/components/ui/dialog';
import { CoachNote, ThemedText } from '@/components/ui/themed-text';
import { DayStrip } from '@/components/week/day-strip';
import { ExerciseRow } from '@/components/week/exercise-row';
import { PlanAction, StartWeekCard } from '@/components/week/plan-cards';
import { PlanningLine } from '@/components/week/planning-line';
import { WeekMenu, type MenuItem } from '@/components/week/week-menu';
import type { Plan, PlanDay } from '@/schema';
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
  dayStripTiles,
  unplannedDay,
  weekDone,
  type MissingFeel,
  type Resume,
  type ServerDay,
  type Unplanned,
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
  const refused = usePhoneRefused();

  if (!ready) return <View className="flex-1 bg-ground" />;

  // Nothing on this phone yet, so what to show is whatever the server says.
  if (!plan || !draft) {
    if (server.status === 'error') {
      return (
        <Empty
          title={refused ? REFUSED_TITLE : "Can't reach the server"}
          body={refused ? REFUSED_BODY : 'This phone has no plan saved yet, so it needs the server once. Check the connection and try again.'}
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
      {action ? <Button variant="primary" kind="main" style={{ marginTop: 8, paddingHorizontal: 24 }} {...action} /> : null}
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
    // The screen is drawn in the selected day's ink.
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
  const shown = useIsFocused();
  const reduceMotion = useReducedMotion();
  const failure = useSendFailure(plan.week, selected);
  const refused = usePhoneRefused();
  const status = useServerStatus();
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

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 20 }}>
        <WeekHeader week={plan.week} phase={plan.phase} hasMenu={menuItems.length > 0} onMenu={() => setMenu(true)} />

        <DayStrip week={plan.week} tiles={dayStripTiles(plan, draft, server)} selected={selected} onSelect={onSelect} shown={shown} reduceMotion={reduceMotion} />

        {/* A refused day's own send line says it already. */}
        {refused && failure !== 'refused' ? (
          <Notice
            text={`${REFUSED_LINE} Sets you log wait on this phone.`}
            onRetry={() => {
              void status.retry();
              retrySends();
            }}
          />
        ) : null}

        {lines.map((l) => (
          <PlanningLine key={`${l.week}:${l.day}`} week={l.week} day={l.day} />
        ))}

        {canStartWeek && weekDone(plan.week, server, finished) ? (
          <StartWeekCard week={plan.week} onStart={() => setConfirm('week')} />
        ) : null}

        <DayHeading
          title={day ? dayTitle(day) : unplanned?.title}
          status={day ? dayStatus(dayStats(day, draft)) : unplanned?.status}
          missing={missing}
          onOpen={open}
        />

        {day ? (
          <ExerciseList day={day} draft={draft} onOpen={open} />
        ) : (
          <UnplannedCard
            unplanned={unplanned}
            serverWeek={serverWeek}
            running={running}
            onPlan={() => begin(plan.week, selected)}
            onSteps={() => steps(plan.week, selected)}
          />
        )}

        {day ? (
          <Button
            label="+ Add off-plan"
            onPress={() => navigation.navigate('OffPlan', { day: selected })}
            style={{ marginTop: 8 }}
            className="self-start"
          />
        ) : null}

        {day && completed && (failure || (lock.sending && !lock.locked)) ? (
          <SendStatus day={selected} failure={failure} />
        ) : null}

        {canComplete && resume ? (
          <Button
            label={`End Day ${selected} here`}
            tone="inkMuted"
            onPress={() => setAsking(true)}
            style={{ marginTop: 6 }}
            className="self-start"
          />
        ) : null}

        {plan.coachNotes ? <CoachNote text={plan.coachNotes} style={{ marginTop: 14 }} /> : null}
      </ScrollView>

      <DayFooter day={selected} canComplete={canComplete} resume={resume} onComplete={complete} onOpen={open} />

      {day ? (
        <EndDayDialog
          plan={plan}
          draft={draft}
          day={day}
          visible={asking}
          onEnd={complete}
          onClose={() => setAsking(false)}
        />
      ) : null}

      <WeekMenu visible={menu} title={`Week ${plan.week}`} items={menuItems} onClose={() => setMenu(false)} />
      <ReplanDialog
        day={selected}
        visible={confirm === 'replan'}
        onReplan={() => begin(plan.week, selected)}
        onClose={() => setConfirm(null)}
      />
      <StartWeekDialog
        week={plan.week}
        visible={confirm === 'week'}
        onStart={(phase) => begin(plan.week + 1, 1, phase)}
        onClose={() => setConfirm(null)}
      />
      {starter.dialog}

      {lock.locked ? <SendingLock day={selected} /> : null}
    </SafeAreaView>
  );
}

/** The week's title and kind, and the ⋯ that opens its menu when there is anything in it. */
function WeekHeader({
  week,
  phase,
  hasMenu,
  onMenu,
}: {
  week: number;
  phase: string;
  hasMenu: boolean;
  onMenu: () => void;
}) {
  const { tokens, color } = useLook();
  const titleRule = tokens.titleRule ? { borderBottomWidth: tokens.titleRule, borderColor: color('ink') } : {};

  return (
    <View style={{ minHeight: 52, ...titleRule }} className="flex-row items-center justify-between">
      <View style={{ gap: 10 }} className="flex-row items-baseline">
        <ThemedText
          accessibilityRole="header"
          weight={tokens.titleWeight}
          size={tokens.titleSize}
          tone="ink"
          style={{ lineHeight: tokens.titleSize * 1.1, letterSpacing: -0.01 * tokens.titleSize }}>
          Week {week}
        </ThemedText>
        {weekKind(phase) ? (
          <ThemedText weight={600} size={17} tone={tokens.phaseColor}>{weekKind(phase)}</ThemedText>
        ) : null}
      </View>
      {hasMenu ? (
        <Button
          label="⋯"
          weight={400}
          size={22}
          tone="inkMuted"
          onPress={onMenu}
          accessibilityLabel="More"
          style={{ width: 48, alignItems: 'center' }}
        />
      ) : null}
    </View>
  );
}

/** The selected day's title and status, and the way to the exercise still missing How it felt. */
function DayHeading({
  title,
  status,
  missing,
  onOpen,
}: {
  title: string | undefined;
  status: string | undefined;
  missing: MissingFeel | null;
  onOpen: (exerciseIndex: number) => void;
}) {
  const { tokens, color } = useLook();
  const card = { borderRadius: tokens.radius, boxShadow: tokens.chipOutline ? `inset 0 0 0 1px ${color('rule')}` : undefined };

  return (
    <>
      <View style={{ marginTop: 22, gap: 12 }} className="flex-row items-baseline justify-between">
        <ThemedText
          accessibilityRole="header"
          weight={tokens.titleWeight}
          size={24}
          tone={tokens.dayColor}
          className="flex-shrink">
          {title}
        </ThemedText>
        <ThemedText size={15} tone="inkMuted" numberOfLines={1}>
          {status}
        </ThemedText>
      </View>

      {missing ? (
        <Pressable
          onPress={() => onOpen(missing.exerciseIndex)}
          accessibilityRole="button"
          style={{ ...card, marginTop: 12, paddingVertical: 12, paddingHorizontal: 14, gap: 4, backgroundColor: color('surface') }}>
          <ThemedText size={15} tone="ink" style={{ lineHeight: 21 }}>{missing.text}</ThemedText>
          <ThemedText weight={700} size={15} tone={tokens.linkText}>{missing.cta} ›</ThemedText>
        </Pressable>
      ) : null}
    </>
  );
}

/** The day's exercises, in the order they are trained. */
function ExerciseList({
  day,
  draft,
  onOpen,
}: {
  day: PlanDay;
  draft: WeekDraft;
  onOpen: (exerciseIndex: number) => void;
}) {
  const { tokens, color } = useLook();
  const items = dayItems(day, draft);

  return (
    <View
      style={{
        marginTop: 10,
        borderRadius: tokens.radiusLarge,
        paddingVertical: tokens.listPadding[0],
        paddingHorizontal: tokens.listPadding[1],
        backgroundColor: color(tokens.listBg),
        borderTopWidth: tokens.titleRule,
        borderColor: color('ink'),
      }}>
      {items.map((item) => {
        const row = exerciseRow(day.dayNumber, item, items, draft);
        return (
          <ExerciseRow
            key={`${item.exercise.patternId}-${item.ref}`}
            patternId={item.exercise.patternId}
            row={row}
            onPress={() => onOpen(row.opens)}
          />
        );
      })}
    </View>
  );
}

/** What stands where a day has no plan: what became of it, and how to plan it when the server can. */
function UnplannedCard({
  unplanned,
  serverWeek,
  running,
  onPlan,
  onSteps,
}: {
  unplanned: Unplanned | null;
  serverWeek: boolean;
  running: boolean;
  onPlan: () => void;
  onSteps: () => void;
}) {
  const { tokens, color } = useLook();
  const card = { borderRadius: tokens.radius, boxShadow: tokens.chipOutline ? `inset 0 0 0 1px ${color('rule')}` : undefined };

  return (
    <View style={{ ...card, borderRadius: tokens.radiusLarge, marginTop: 14, paddingVertical: 20, paddingHorizontal: 18, gap: 12, backgroundColor: color(tokens.planBg) }}>
      <ThemedText size={16} tone="ink" style={{ lineHeight: 24 }}>{unplanned?.text}</ThemedText>
      {serverWeek && unplanned ? (
        <PlanAction state={unplanned.state} running={running} onPlan={onPlan} onSteps={onSteps} />
      ) : null}
    </View>
  );
}

/** Under a completed day: that its sets are on their way, or why they are not. */
function SendStatus({ day, failure }: { day: number; failure: 'offline' | 'failed' | 'refused' | null }) {
  const bad = failure === 'failed' || failure === 'refused';
  return (
    <Notice
      text={
        failure === 'refused'
          ? `${REFUSED_LINE} Day ${day}'s sets are saved on this phone.`
          : failure === 'failed'
            ? `Couldn't send Day ${day}'s sets. Trying again on its own.`
            : failure === 'offline'
              ? `Day ${day}'s sets are saved on this phone. They'll send on their own when there's signal.`
              : `Sending Day ${day}'s sets…`
      }
      bad={bad}
      onRetry={bad ? () => retrySends() : undefined}
    />
  );
}

/** A dot and one line, in the day's ink; `bad` for a refusal, with a way to try again. */
function Notice({ text, bad = true, onRetry }: { text: string; bad?: boolean; onRetry?: () => void }) {
  const { color } = useLook();

  return (
    <View style={{ marginTop: 6, gap: 10 }} className="flex-row items-start">
      <View
        style={{
          width: 8,
          height: 8,
          marginTop: 6,
          borderRadius: 4,
          boxShadow: `inset 0 0 0 1.5px ${color(bad ? 'changed' : 'inkMuted')}`,
        }}
      />
      <ThemedText size={14} tone={bad ? 'changed' : 'inkMuted'} style={{ lineHeight: 20 }} className="flex-1">
        {text}
      </ThemedText>
      {/* Its label sits on the message's first line. */}
      {onRetry ? <Button label="Retry" onPress={onRetry} style={{ marginTop: -14 }} /> : null}
    </View>
  );
}

/** Covers the screen while the day is being sent, so nothing is pressed under it. */
function SendingLock({ day }: { day: number }) {
  const { tokens, color } = useLook();

  return (
    <View
      onStartShouldSetResponder={() => true}
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, { backgroundColor: color(tokens.scrim) }]}
      className="items-center justify-center">
      <View style={{ borderRadius: tokens.radius, paddingVertical: 14, paddingHorizontal: 22, backgroundColor: color('surface') }}>
        <ThemedText weight={600} size={17} tone="ink">{`Sending Day ${day}…`}</ThemedText>
      </View>
    </View>
  );
}

/** Pinned below the day: Complete once every exercise is done, otherwise Resume where it stopped. */
function DayFooter({
  day,
  canComplete,
  resume,
  onComplete,
  onOpen,
}: {
  day: number;
  canComplete: boolean;
  resume: Resume | null;
  onComplete: () => void;
  onOpen: (exerciseIndex: number) => void;
}) {
  if (canComplete && !resume) {
    return (
      <View style={{ paddingTop: 10, paddingHorizontal: 16, paddingBottom: 12 }}>
        <BigButton label={`Complete Day ${day}`} onPress={onComplete} />
      </View>
    );
  }
  if (!resume) return null;
  return (
    <View style={{ paddingTop: 10, paddingHorizontal: 16, paddingBottom: 12 }}>
      <BigButton
        label={resume.name}
        value={`set ${resume.set} ›`}
        onPress={() => onOpen(resume.exerciseIndex)}
        accessibilityLabel={`Resume ${resume.name}, set ${resume.set}`}
      />
    </View>
  );
}

/** Ending a day before every exercise is done asks first. */
function EndDayDialog({
  plan,
  draft,
  day,
  visible,
  onEnd,
  onClose,
}: {
  plan: Plan;
  draft: WeekDraft;
  day: PlanDay;
  visible: boolean;
  onEnd: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      visible={visible}
      title={`End Day ${day.dayNumber} here?`}
      supportingText={endDayText(plan, draft, day)}
      actions={[
        { label: 'Keep going', onPress: onClose },
        { label: 'End day and send', onPress: onEnd, tone: 'action' },
      ]}
      onDismiss={onClose}
    />
  );
}

/** Planning a day again replaces the plan it has. */
function ReplanDialog({
  day,
  visible,
  onReplan,
  onClose,
}: {
  day: number;
  visible: boolean;
  onReplan: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      visible={visible}
      title={`Plan Day ${day} again from scratch?`}
      supportingText="The coach replaces today's plan."
      actions={[
        { label: 'Keep it', onPress: onClose },
        { label: 'Plan again', onPress: onReplan, tone: 'action' },
      ]}
      onDismiss={onClose}
    />
  );
}

/** Starting the next week early, as a normal week or a lighter one. */
function StartWeekDialog({
  week,
  visible,
  onStart,
  onClose,
}: {
  week: number;
  visible: boolean;
  onStart: (phase: Phase) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      visible={visible}
      title={`Start Week ${week + 1}?`}
      supportingText={`Its Day 1 is planned now. Days of Week ${week} not trained stay in History as not logged.`}
      actions={[{ label: 'Not now', onPress: onClose }]}
      onDismiss={onClose}>
      <DialogOption
        label="Normal week"
        description="Loads go up where you've earned it."
        onPress={() => onStart('build')}
      />
      <DialogOption
        label="Lighter week"
        description="For pain or real soreness, not a missed day. Lighter loads, 12-15 reps."
        onPress={() => onStart('ease')}
      />
    </Dialog>
  );
}
