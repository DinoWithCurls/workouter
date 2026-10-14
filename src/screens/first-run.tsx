import { type NavigationContainerRefWithCurrent, useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { noProfile, useClient, useProfile, useSaveSetup, useWeeks } from '@/api/query';
import type { Profile } from '@/api/schema';
import { Stepper } from '@/components/ui/stepper';
import { Switch } from '@/components/ui/switch';
import { Chips, Field, Label } from '@/components/you/sheets';
import {
  type Answers,
  answersFrom,
  dayCounts,
  experienceOptions,
  goalOptions,
  mergeAnswers,
  type NewIssue,
  splitForDays,
  splitOptions,
  summary,
  toggleGoal,
} from '@/store/first-run';
import { ISSUE_AREAS, ISSUE_KINDS, LIMITS, localDate } from '@/store/profile-edit';
import { saveFailure } from '@/store/you';
import { newestPlanned } from '@/sync/server-sync';
import { useStartPlanning } from '@/sync/planning';
import { sepLineStyle } from '@/theme/looks';
import { useLook } from '@/theme/look';

/** Welcome, four questions, then Ready. */
const LAST_STEP = 6;
const NEXT_LABELS = ['Start', 'Next', 'Next', 'Next', 'Next', 'Next'];

/**
 * Opens First run, once, when the server answers that it has no profile yet. Any other
 * answer, and no answer, leaves the app as it is: an offline phone has its normal
 * empty states, and Settings can open First run later.
 */
export function FirstRunGate({ navigation }: { navigation: NavigationContainerRefWithCurrent<ReactNavigation.RootParamList> }) {
  const client = useClient();

  useEffect(() => {
    let live = true;
    const open = () => {
      // Tabs stays under it, so leaving First run is going back.
      const go = () => navigation.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'FirstRun' }] });
      if (navigation.isReady()) go();
      else {
        const off = navigation.addListener('state', () => {
          off();
          go();
        });
      }
    };
    // Asked of the client, not the query cache: a profile cached this early would reach You
    // before its view does, and the page would draw ids where names belong.
    // Async, so that a client that throws instead of rejecting is no answer either.
    (async () => client.profile())().catch((e) => {
      if (live && noProfile(e)) open();
    });
    return () => {
      live = false;
    };
    // Once per launch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

/**
 * First run: who the coach is planning for, in five questions. It starts from the
 * stored profile when there is one, so running it again is a review, and changes only
 * what was changed.
 */
export default function FirstRunScreen() {
  const navigation = useNavigation();
  const { color, font } = useLook();
  const profile = useProfile();

  // No profile is an answer, not a failure; any other failure with nothing cached is.
  // The answers start from what the server says now: a cached profile is used only
  // when the server can't be asked, since it may be one the server no longer has.
  const answered = profile.isFetchedAfterMount || profile.fetchStatus === 'paused';
  const { refetch } = profile;
  useEffect(() => {
    refetch();
  }, [refetch]);
  const stored: Profile | null | undefined = noProfile(profile.error) ? null : answered ? profile.data : undefined;

  if (stored === undefined) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-ground p-8">
        <Text style={{ ...font('text', 400), fontSize: 16, color: color('inkMuted') }}>
          {profile.isError ? "Can't reach the server to read your profile." : 'Reading your profile…'}
        </Text>
        {profile.isError ? (
          <View style={{ gap: 8 }} className="flex-row">
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              style={{ height: 52, paddingHorizontal: 18, boxShadow: `inset 0 0 0 1.5px ${color('rule')}`, borderRadius: 14 }}
              className="items-center justify-center">
              <Text style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => profile.refetch()}
              accessibilityRole="button"
              style={{ height: 52, paddingHorizontal: 18, backgroundColor: color('action'), borderRadius: 14 }}
              className="items-center justify-center">
              <Text style={{ ...font('text', 700), fontSize: 15, color: color('actionInk') }}>Try again</Text>
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    );
  }
  return <Steps stored={stored} />;
}

function Steps({ stored }: { stored: Profile | null }) {
  const navigation = useNavigation();
  const { tokens, color, font } = useLook();
  const reduceMotion = useReducedMotion();
  const weeks = useWeeks();
  const save = useSaveSetup();
  const starter = useStartPlanning();
  // The answers start where the profile is, and the profile is merged against where it was.
  const [initial] = useState(() => answersFrom(stored));
  const [a, setA] = useState<Answers>(initial);
  const [step, setStep] = useState(0);
  const [starting, setStarting] = useState(false);

  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = reduceMotion ? step / LAST_STEP : withTiming(step / LAST_STEP, { duration: 240, easing: Easing.out(Easing.cubic) });
  }, [step, reduceMotion, progress]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const set = (patch: Partial<Answers>) => setA((prev) => ({ ...prev, ...patch }));
  // A server with no week yet is where the first day is planned; any other is only saved to.
  const planFirstDay = weeks.data != null && weeks.data.weeks.length === 0;
  const busy = save.isPending || starting;

  const go = (to: number) => {
    save.reset();
    setStep(to);
  };

  const finish = async () => {
    try {
      // What hurts is dated to the week it is told in, as the You screen dates it.
      const when = { today: localDate(new Date()), week: newestPlanned(weeks.data) ?? 1 };
      await save.mutateAsync((current) => mergeAnswers(current, initial, a, when));
    } catch {
      // Stays on Ready with why, from `save.error`; every answer is kept.
      return;
    }
    if (!planFirstDay) {
      navigation.goBack();
      return;
    }
    setStarting(true);
    try {
      // Planning's own screen takes over, with Week under it, as Start Week does.
      if (await starter.run(1, 1)) {
        navigation.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'Planning', params: { week: 1, day: 1 } }] });
      }
    } finally {
      setStarting(false);
    }
  };

  const title = (text: string) => (
    <Text accessibilityRole="header" style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 28, color: color('ink') }}>
      {text}
    </Text>
  );
  const note = (text: string, extra: object = {}) => (
    <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 21.75, color: color('inkMuted'), ...extra }}>{text}</Text>
  );
  const label = (text: string, extra: object = {}) => (
    <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted'), ...extra }}>{text}</Text>
  );

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top', 'bottom']}>
      <View style={{ height: 4, marginTop: 12, marginHorizontal: 20, borderRadius: 2, backgroundColor: color('rule') }}>
        <Animated.View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Step ${step + 1} of ${LAST_STEP + 1}`}
          style={[{ height: 4, borderRadius: 2, backgroundColor: color('ink') }, fill]}
        />
      </View>

      <ScrollView contentContainerStyle={{ paddingTop: 28, paddingHorizontal: 20, paddingBottom: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        {step === 0 ? (
          <View style={{ gap: 14, paddingTop: 60 }}>
            <Image
              source={require('@/assets/images/icon.png')}
              accessibilityIgnoresInvertColors
              style={{ width: 88, height: 88, borderRadius: 44 }}
            />
            <Text
              accessibilityRole="header"
              style={{ ...font('text', tokens.titleFw, tokens.titleW), fontSize: 44, lineHeight: 44, color: color('ink') }}>
              workouter
            </Text>
            <Text style={{ ...font('text', 400), fontSize: 18, lineHeight: 27, color: color('note') }}>
              A logbook with a coach attached. The coach plans one day at a time from what you actually did; this app shows the plan at
              the gym and records what happened.
            </Text>
            {note("Five quick questions so the coach knows who it's planning for. No account needed.", { fontSize: 16, lineHeight: 24 })}
          </View>
        ) : null}

        {step === 1 ? (
          <>
            {title('What are you training for?')}
            {note('Pick up to three.')}
            <View style={{ gap: 8 }}>
              {goalOptions(initial).map((g) => (
                <Option key={g} label={g} role="checkbox" selected={a.goals.includes(g)} onPress={() => set({ goals: toggleGoal(a.goals, g) })} />
              ))}
            </View>
          </>
        ) : null}

        {step === 2 ? (
          <>
            {title('How long have you been lifting?')}
            <View accessibilityRole="radiogroup" accessibilityLabel="How long you have been lifting" style={{ gap: 8 }}>
              {experienceOptions(initial).map((e) => (
                <Option key={e} label={e} role="radio" selected={a.experience === e} onPress={() => set({ experience: e })} />
              ))}
            </View>
          </>
        ) : null}

        {step === 3 ? (
          <>
            {title('Your week')}
            {label('Days per week')}
            <View accessibilityRole="radiogroup" accessibilityLabel="Days per week" style={{ gap: 6 }} className="flex-row flex-wrap">
              {dayCounts(initial).map((d) => (
                <Option
                  key={d}
                  label={String(d)}
                  accessibilityLabel={`${d} days`}
                  role="radio"
                  selected={a.days === d}
                  numeric
                  onPress={() => set({ days: d, split: splitForDays(d, initial) })}
                />
              ))}
            </View>
            {label('Split', { marginTop: 6 })}
            <View accessibilityRole="radiogroup" accessibilityLabel="Split" style={{ gap: 6 }}>
              {splitOptions(a.days, initial).map((s) => (
                <Option
                  key={s.label}
                  label={s.label}
                  role="radio"
                  small
                  selected={s.days.join() === a.split.join()}
                  onPress={() => set({ split: s.days })}
                />
              ))}
            </View>
            <View style={{ marginTop: 6 }}>
              <Stepper
                label="Time per day"
                value={a.minutes}
                unit="min"
                {...LIMITS.minutes}
                onChange={(minutes) => set({ minutes, lastMinutes: Math.max(a.lastMinutes, minutes + LIMITS.minutes.step) })}
              />
            </View>
            <Pressable
              onPress={() => set({ longDay: !a.longDay })}
              accessibilityRole="none"
              style={{ minHeight: 52, gap: 12, ...sepLineStyle(tokens, color('rule')) }}
              className="flex-row items-center justify-between">
              <Text style={{ ...font('text', 400), fontSize: 16, color: color('ink') }}>One longer day?</Text>
              <Switch value={a.longDay} onChange={(longDay) => set({ longDay })} accessibilityLabel="One longer day" />
            </Pressable>
            {a.longDay ? (
              <Stepper
                label="Last day"
                value={a.lastMinutes}
                unit="min"
                {...LIMITS.lastMinutes}
                min={a.minutes + LIMITS.minutes.step}
                onChange={(lastMinutes) => set({ lastMinutes })}
              />
            ) : null}
          </>
        ) : null}

        {step === 4 ? (
          <>
            {title('Height and bodyweight')}
            {note('Used for starting loads. You can add a new bodyweight reading any time.')}
            <Stepper label="Height" value={a.heightCm} unit="cm" large {...LIMITS.heightCm} onChange={(heightCm) => set({ heightCm })} />
            <Stepper label="Bodyweight" value={a.weightKg} unit="kg" large {...LIMITS.weightKg} onChange={(weightKg) => set({ weightKg })} />
          </>
        ) : null}

        {step === 5 ? (
          <>
            {title('Anything hurting?')}
            {note('The coach plans around it from the first day. Skip this if nothing hurts.')}
            {a.issues.map((issue, i) => (
              <View key={i} style={{ minHeight: 48, gap: 12, ...sepLineStyle(tokens, color('rule')) }} className="flex-row items-center justify-between">
                <Text style={{ ...font('text', 600), flexShrink: 1, fontSize: 16, color: color('ink') }}>
                  {issue.area}, {issue.kind.toLowerCase()}
                  {issue.note ? <Text style={{ ...font('text', 400), color: color('inkMuted') }}> · {issue.note}</Text> : null}
                </Text>
                <Pressable
                  onPress={() => set({ issues: a.issues.filter((_, j) => j !== i) })}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${issue.area}, ${issue.kind.toLowerCase()}`}
                  style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ ...font('text', 600), fontSize: 15, color: color('inkMuted') }}>Remove</Text>
                </Pressable>
              </View>
            ))}
            <HurtForm onAdd={(issue) => set({ issues: [...a.issues, issue] })} />
          </>
        ) : null}

        {step === 6 ? (
          <>
            {title(planFirstDay ? 'Ready to plan Day 1' : 'Ready to save')}
            {note(
              planFirstDay
                ? "The coach takes a few minutes. You can leave; a notification says when it's ready."
                : 'This updates your profile. Your plan and your log stay as they are.',
            )}
            <View>
              {summary(a).map((row) => (
                <View
                  key={row.k}
                  style={{ minHeight: 48, gap: 12, ...sepLineStyle(tokens, color('rule')) }}
                  className="flex-row items-center justify-between">
                  <Text style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>{row.k}</Text>
                  <Text style={{ ...font('text', 600), flexShrink: 1, fontSize: 16, color: color('ink'), textAlign: 'right' }}>{row.v}</Text>
                </View>
              ))}
            </View>
            {save.error ? (
              <View
                accessibilityRole="alert"
                style={{ gap: 2, padding: 12, borderRadius: tokens.r, boxShadow: `inset 0 0 0 1.5px ${color('changed')}` }}>
                <Text style={{ ...font('text', 700), fontSize: 15, color: color('changed') }}>Couldn&apos;t save</Text>
                <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 22, color: color('ink') }}>{saveFailure(save.error)}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <View style={{ gap: 8, paddingTop: 10, paddingHorizontal: 16, paddingBottom: 14 }} className="flex-row">
        <Pressable
          onPress={() => (step === 0 ? navigation.goBack() : go(step - 1))}
          disabled={busy}
          accessibilityRole="button"
          style={{
            height: 60,
            paddingHorizontal: 18,
            borderRadius: tokens.rBtn,
            boxShadow: `inset 0 0 0 1.5px ${color('rule')}`,
            opacity: busy ? 0.5 : 1,
          }}
          className="items-center justify-center">
          <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>{step === 0 ? 'Cancel' : 'Back'}</Text>
        </Pressable>
        <Pressable
          onPress={step === LAST_STEP ? finish : () => go(step + 1)}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={busy ? { disabled: true, busy: true } : undefined}
          style={{ height: 60, flex: 1, borderRadius: tokens.rBtn, backgroundColor: color('action'), opacity: busy ? 0.5 : 1 }}
          className="items-center justify-center">
          <Text style={{ ...font('text', 700), fontSize: 18, color: color('actionInk') }}>
            {busy ? 'Saving…' : step === LAST_STEP ? (planFirstDay ? 'Plan Day 1' : 'Save') : NEXT_LABELS[step]}
          </Text>
        </Pressable>
      </View>
      {starter.dialog}
    </SafeAreaView>
  );
}

/** Where it hurts and what it is, as Something hurts asks; added to the list, then cleared for another. */
function HurtForm({ onAdd }: { onAdd: (issue: NewIssue) => void }) {
  const { tokens, color, font } = useLook();
  const [area, setArea] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [text, setText] = useState('');
  const ready = !!area && !!kind;
  const plain = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));
  return (
    <View style={{ gap: 10 }}>
      <Label>Where</Label>
      <Chips label="Where" options={plain(ISSUE_AREAS)} picked={area ? [area] : []} onPage onPick={setArea} />
      <Label>What</Label>
      <Chips label="What" options={plain(ISSUE_KINDS)} picked={kind ? [kind] : []} onPage onPick={setKind} />
      <Field label="Note (optional)" value={text} onChange={setText} />
      <Pressable
        onPress={() => {
          if (!area || !kind) return;
          onAdd({ area, kind, note: text.trim() });
          setArea(null);
          setKind(null);
          setText('');
        }}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}
        style={{ height: 52, borderRadius: tokens.rBtn, boxShadow: `inset 0 0 0 1.5px ${color('rule')}`, opacity: ready ? 1 : 0.5 }}
        className="items-center justify-center">
        <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>Tell the coach</Text>
      </Pressable>
    </View>
  );
}

/** One choice on a step: the selected one is `onBg`, the rest the look's off colour. */
function Option({
  label,
  selected,
  onPress,
  role,
  small = false,
  numeric = false,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role: 'radio' | 'checkbox';
  /** The split buttons: 56 and 16. */
  small?: boolean;
  /** The day counts: a number, in a grid. */
  numeric?: boolean;
  accessibilityLabel?: string;
}) {
  const { tokens, color, font } = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected }}
      style={{
        // A stored answer in his own words wraps, so the button grows with it.
        minHeight: numeric ? 56 : small ? 56 : 60,
        paddingVertical: 8,
        paddingHorizontal: numeric ? 0 : 18,
        borderRadius: tokens.rBtn,
        backgroundColor: color(selected ? tokens.onBg : tokens.offBg),
        boxShadow: !selected && tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
        ...(numeric ? { flexGrow: 1, flexBasis: '22%' } : {}),
      }}
      className={numeric ? 'items-center justify-center' : 'justify-center'}>
      <Text
        style={{
          ...(numeric ? font('num', 800, tokens.numW) : font('text', 600)),
          fontSize: numeric ? 22 : small ? 16 : 17,
          textAlign: numeric ? 'center' : 'left',
          color: color(selected ? tokens.onFg : 'ink'),
        }}>
        {label}
      </Text>
    </Pressable>
  );
}
