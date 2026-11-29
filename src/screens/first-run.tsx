import { type NavigationContainerRefWithCurrent, useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { noProfile, useClient, useProfile, useSaveSetup, useWeeks } from '@/api/query';
import { isRefused, REFUSED_LINE } from '@/api/refused';
import type { Profile } from '@/api/schema';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/ui/choice';
import { Stepper } from '@/components/ui/stepper';
import { Switch } from '@/components/ui/switch';
import { ThemedText } from '@/components/ui/themed-text';
import { Chips, Field, Label, SaveFailure } from '@/components/you/sheets';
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
  readySummary,
  toggleGoal,
} from '@/store/first-run';
import { ISSUE_AREAS, ISSUE_KINDS, LIMITS, localDate } from '@/store/profile-edit';
import { newestPlanned } from '@/sync/server-sync';
import { useStartPlanning } from '@/sync/planning';
import { dividerStyle } from '@/theme/looks';
import { useLook } from '@/theme/look';

/** Welcome, five questions, then Ready. */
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
        <ThemedText size={16} tone="inkMuted">
          {profile.isError
            ? isRefused(profile.error)
              ? REFUSED_LINE
              : "Can't reach the server to read your profile."
            : 'Reading your profile…'}
        </ThemedText>
        {profile.isError ? (
          <View style={{ gap: 8 }} className="flex-row">
            <Button variant="outline" kind="back" label="Cancel" onPress={() => navigation.goBack()} />
            <Button variant="primary" kind="main" label="Try again" onPress={() => profile.refetch()} style={{ paddingHorizontal: 18 }} />
          </View>
        ) : null}
      </SafeAreaView>
    );
  }
  return <Steps stored={stored} />;
}

function Steps({ stored }: { stored: Profile | null }) {
  const navigation = useNavigation();
  const { tokens, color } = useLook();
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
    <ThemedText accessibilityRole="header" weight={tokens.titleWeight} size={28} tone="ink">
      {text}
    </ThemedText>
  );
  const note = (text: string, extra: object = {}) => (
    <ThemedText size={15} tone="inkMuted" style={{ lineHeight: 21.75, ...extra }}>{text}</ThemedText>
  );
  const label = (text: string, extra: object = {}) => (
    <ThemedText weight={600} size={15} tone="inkMuted" style={extra}>{text}</ThemedText>
  );
  const row = { minHeight: 48, gap: 12, ...dividerStyle(tokens, color('rule')) };
  // A stored answer in the user's own words wraps, so a choice grows with it.
  const option = { size: 17, style: { minHeight: 60, paddingVertical: 8, paddingHorizontal: 18 } };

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
            <ThemedText accessibilityRole="header" weight={tokens.titleWeight} size={44} tone="ink" style={{ lineHeight: 44 }}>
              workouter
            </ThemedText>
            <ThemedText size={18} tone="note" style={{ lineHeight: 27 }}>
              A logbook with a coach attached. The coach plans one day at a time from what you actually did; this app shows the plan at
              the gym and records what happened.
            </ThemedText>
            {note("Five quick questions so the coach knows who it's planning for. No account needed.", { fontSize: 16, lineHeight: 24 })}
          </View>
        ) : null}

        {step === 1 ? (
          <>
            {title('What are you training for?')}
            {note('Pick up to three.')}
            <View style={{ gap: 8 }}>
              {goalOptions(initial).map((g) => (
                <Choice
                  key={g}
                  label={g}
                  role="checkbox"
                  selected={a.goals.includes(g)}
                  onPress={() => set({ goals: toggleGoal(a.goals, g) })}
                  {...option}
                />
              ))}
            </View>
          </>
        ) : null}

        {step === 2 ? (
          <>
            {title('How long have you been lifting?')}
            <View accessibilityRole="radiogroup" accessibilityLabel="How long you have been lifting" style={{ gap: 8 }}>
              {experienceOptions(initial).map((e) => (
                <Choice key={e} label={e} selected={a.experience === e} onPress={() => set({ experience: e })} {...option} />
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
                <Choice
                  key={d}
                  label={String(d)}
                  accessibilityLabel={`${d} days`}
                  selected={a.days === d}
                  onPress={() => set({ days: d, split: splitForDays(d, initial) })}
                  num
                  weight={800}
                  size={22}
                  style={{ minHeight: 56, paddingVertical: 8, flexGrow: 1, flexBasis: '22%', alignItems: 'center' }}
                />
              ))}
            </View>
            {label('Split', { marginTop: 6 })}
            <View accessibilityRole="radiogroup" accessibilityLabel="Split" style={{ gap: 6 }}>
              {splitOptions(a.days, initial).map((s) => (
                <Choice
                  key={s.label}
                  label={s.label}
                  selected={s.days.join() === a.split.join()}
                  onPress={() => set({ split: s.days })}
                  {...option}
                  size={16}
                  style={[option.style, { minHeight: 56 }]}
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
              style={{ minHeight: 52, gap: 12, ...dividerStyle(tokens, color('rule')) }}
              className="flex-row items-center justify-between">
              <ThemedText size={16} tone="ink">One longer day?</ThemedText>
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
              <View key={i} style={row} className="flex-row items-center justify-between">
                <ThemedText weight={600} size={16} tone="ink" className="flex-shrink">
                  {issue.area}, {issue.kind.toLowerCase()}
                  {issue.note ? <ThemedText tone="inkMuted"> · {issue.note}</ThemedText> : null}
                </ThemedText>
                <Button
                  label="Remove"
                  tone="inkMuted"
                  onPress={() => set({ issues: a.issues.filter((_, j) => j !== i) })}
                  accessibilityLabel={`Remove ${issue.area}, ${issue.kind.toLowerCase()}`}
                />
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
              {readySummary(a).map((r) => (
                <View key={r.label} style={row} className="flex-row items-center justify-between">
                  <ThemedText size={15} tone="inkMuted">{r.label}</ThemedText>
                  <ThemedText weight={600} size={16} tone="ink" style={{ flexShrink: 1, textAlign: 'right' }}>{r.value}</ThemedText>
                </View>
              ))}
            </View>
            <SaveFailure error={save.error} />
          </>
        ) : null}
      </ScrollView>

      <View style={{ gap: 8, paddingTop: 10, paddingHorizontal: 16, paddingBottom: 14 }} className="flex-row">
        <Button
          variant="outline"
          kind="back"
          label={step === 0 ? 'Cancel' : 'Back'}
          onPress={() => (step === 0 ? navigation.goBack() : go(step - 1))}
          disabled={busy}
        />
        <Button
          variant="primary"
          kind="main"
          label={busy ? 'Saving…' : step === LAST_STEP ? (planFirstDay ? 'Plan Day 1' : 'Save') : NEXT_LABELS[step]}
          onPress={step === LAST_STEP ? finish : () => go(step + 1)}
          disabled={busy}
          accessibilityState={busy ? { busy: true } : undefined}
          className="flex-1"
        />
      </View>
      {starter.dialog}
    </SafeAreaView>
  );
}

/** Where it hurts and what it is, as Something hurts asks; added to the list, then cleared for another. */
function HurtForm({ onAdd }: { onAdd: (issue: NewIssue) => void }) {
  const [area, setArea] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [text, setText] = useState('');
  const ready = !!area && !!kind;
  const plain = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));
  return (
    <View style={{ gap: 10 }}>
      <Label>Where</Label>
      <Chips label="Where" options={plain(ISSUE_AREAS)} picked={area ? [area] : []} onPick={setArea} />
      <Label>What</Label>
      <Chips label="What" options={plain(ISSUE_KINDS)} picked={kind ? [kind] : []} onPick={setKind} />
      <Field label="Note (optional)" value={text} onChange={setText} />
      <Button
        variant="outline"
        label="Tell the coach"
        size={16}
        onPress={() => {
          if (!area || !kind) return;
          onAdd({ area, kind, note: text.trim() });
          setArea(null);
          setKind(null);
          setText('');
        }}
        disabled={!ready}
        height={52}
      />
    </View>
  );
}
