import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWeeks } from '@/api/query';
import { armThrowOnNextScreen } from '@/components/screen-boundary';
import { Dialog, DialogOption } from '@/components/ui/dialog';
import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { Switch } from '@/components/ui/switch';
import { getPattern } from '@/data';
import { copyLogToClipboard, shareLog } from '@/lib/export';
import type { Plan } from '@/schema';
import { buildLogJson, findMissingDifficulty, type WeekDraft } from '@/store/log';
import { usePrefs } from '@/store/prefs';
import { useStore } from '@/store/store';
import { newestPlanned, retrySends, useWaitingDays } from '@/sync/server-sync';
import { font as lookFont, lookTokens, paint, sepLineStyle } from '@/theme/looks';
import { useLook } from '@/theme/look';
import {
  LOOK_LABELS,
  LOOKS,
  type Look,
  type Scheme,
  type SchemePreference,
} from '@/theme/palettes';

const LOOK_DESCRIPTIONS: Record<Look, string> = {
  floor: 'Dark-first, one signal yellow, big condensed numbers',
  day: 'Each day type has its own colour',
  ledger: 'Paper and ink, numbers in columns',
};

const MODES: { value: SchemePreference; label: string }[] = [
  { value: 'system', label: 'Follow phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/**
 * Settings, reached from You: the look, light/dark, the rest timer, units, what is
 * waiting to send, Paste a plan, First run, and the week's log as a file.
 */
export default function SettingsScreen() {
  const navigation = useNavigation();
  const { look, setLook, scheme, schemePreference, setSchemePreference, tokens, color, font } =
    useLook();
  const { plan, draft } = useStore();
  const { restTimer, setRestTimer } = usePrefs();
  const sentWeek = newestPlanned(useWeeks().data);
  const waiting = useWaitingDays(sentWeek);

  const sectionLabel = (text: string, marginTop: number) => (
    <Text style={{ ...font('text', 700), fontSize: 14, marginTop, color: color('inkMuted') }}>
      {text}
    </Text>
  );

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <PageHeader back="You" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text
          accessibilityRole="header"
          style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 28, color: color('ink') }}>
          Settings
        </Text>

        {sectionLabel('Look', 18)}
        <View style={{ marginTop: 8, gap: 10 }}>
          {LOOKS.map((k) => (
            <LookCard
              key={k}
              look={k}
              scheme={scheme}
              selected={k === look}
              onPress={() => setLook(k)}
            />
          ))}
        </View>

        <View style={{ marginTop: 16 }}>
          <Segmented
            accessibilityLabel="Light or dark"
            options={MODES}
            value={schemePreference}
            onChange={(next) => next && setSchemePreference(next)}
          />
        </View>

        {sectionLabel('Training', 24)}
        <Pressable
          onPress={() => setRestTimer(!restTimer)}
          accessibilityRole="none"
          style={{ minHeight: 60, gap: 12, ...sepLineStyle(tokens, color('rule')) }}
          className="flex-row items-center justify-between">
          <View style={{ gap: 2 }} className="flex-shrink">
            <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>Rest timer</Text>
            <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>Counts the rest after each set</Text>
          </View>
          <Switch value={restTimer} onChange={setRestTimer} accessibilityLabel="Rest timer" />
        </Pressable>
        <View style={{ minHeight: 60, ...sepLineStyle(tokens, color('rule')) }} className="flex-row items-center justify-between">
          <View style={{ gap: 2 }}>
            <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>Units</Text>
            <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>lb comes later</Text>
          </View>
          <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>kg</Text>
        </View>

        {sectionLabel('Sync', 24)}
        <View style={{ minHeight: 60, gap: 12, ...sepLineStyle(tokens, color('rule')) }} className="flex-row items-center justify-between">
          <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 21, color: color('ink') }} className="flex-shrink">
            {syncLine(waiting, sentWeek, plan?.week)}
          </Text>
          {plan?.week === sentWeek && waiting.completed.length + waiting.inProgress.length > 0 ? (
            <Pressable onPress={() => retrySends(true)} accessibilityRole="button" style={{ height: 48, paddingHorizontal: 4 }} className="justify-center">
              <Text style={{ ...font('text', 700), fontSize: 15, color: color('ink') }}>Send now</Text>
            </Pressable>
          ) : null}
        </View>

        {sectionLabel('Plans', 24)}
        <LinkRow
          title="Paste a plan"
          sub="If the coach can't be reached"
          onPress={() => navigation.navigate('PasteAPlan')}
        />
        <LinkRow title="Run first-time setup" onPress={() => navigation.navigate('FirstRun')} />
        {plan && draft ? <ExportLog plan={plan} draft={draft} /> : null}

        {__DEV__ ? (
          <>
            {sectionLabel('Development', 24)}
            <BreakRow />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * What is still to reach the server: completed days, which send on their own, and days
 * in progress, which wait for Complete or Send now. Only the server's own week is ever
 * sent; a pasted week stays on the phone and leaves by Export.
 */
export function syncLine(
  waiting: { completed: number[]; inProgress: number[] },
  sentWeek: number | undefined,
  planWeek: number | undefined,
): string {
  if (planWeek != null && planWeek !== sentWeek) return `Week ${planWeek} was pasted, so its log stays on this phone. Export it below.`;
  const { completed, inProgress } = waiting;
  if (completed.length + inProgress.length === 0) return 'Everything is sent.';
  const days = (list: number[]) => (list.length > 1 ? `Days ${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `Day ${list[0]}`);
  return [
    completed.length > 0 ? `${days(completed)} ${completed.length > 1 ? 'are' : 'is'} waiting to send.` : '',
    inProgress.length > 0
      ? `${days(inProgress)} ${inProgress.length > 1 ? 'are' : 'is'} in progress on this phone; ${inProgress.length > 1 ? "they're" : "it's"} sent when you complete ${inProgress.length > 1 ? 'them' : 'it'}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** A row that leads somewhere: a title, a line under it, and a chevron. */
function LinkRow({ title, sub, onPress }: { title: string; sub?: string; onPress: () => void }) {
  const { tokens, color, font } = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ minHeight: 60, ...sepLineStyle(tokens, color('rule')) }}
      className="flex-row items-center justify-between">
      <View style={{ gap: 2 }}>
        <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }}>{title}</Text>
        {sub ? <Text style={{ ...font('text', 400), fontSize: 14, color: color('inkMuted') }}>{sub}</Text> : null}
      </View>
      <Text style={{ ...font('text', 400), fontSize: 20, color: color('inkMuted') }}>›</Text>
    </Pressable>
  );
}

/** Breaks the next screen that opens, to see Recovery on a phone. Development builds only. */
function BreakRow() {
  const [armed, setArmed] = useState(false);
  return (
    <LinkRow
      title="Throw on next screen"
      sub={armed ? 'Armed: the next screen you open breaks.' : 'Shows Recovery. Development builds only.'}
      onPress={() => {
        armThrowOnNextScreen();
        setArmed(true);
      }}
    />
  );
}

/**
 * The week's log as JSON, by clipboard or share sheet: the way a log leaves the
 * phone when the server can't take it. It asks for How it felt first, which the
 * next plan is built from.
 */
function ExportLog({ plan, draft }: { plan: Plan; draft: WeekDraft }) {
  const navigation = useNavigation();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const log = buildLogJson(plan, draft);
  const logged = log.days.reduce((n, d) => n + d.exercises.length, 0);
  const missing = findMissingDifficulty(plan, draft);

  // The dialog closes first in both, and the `catch` guarantees it: a throw would
  // otherwise leave the dialog open with no feedback.
  const onCopy = async () => {
    setOpen(false);
    try {
      await copyLogToClipboard(log);
      setCopied(true);
    } catch {
      setFailed(true);
    }
  };

  const onShare = async () => {
    setOpen(false);
    try {
      await shareLog(log);
    } catch {
      setFailed(true);
    }
  };

  const goToMissing = () => {
    const first = missing[0];
    if (!first) return;
    setOpen(false);
    navigation.navigate('Logging', { day: first.dayNumber, exerciseIndex: first.exerciseIndex });
  };

  /** One object per state rather than parallel ternaries. */
  const dialog =
    logged === 0
      ? {
          title: 'Nothing logged yet',
          supportingText: 'Log at least one set before exporting this week.',
          action: { label: 'OK', onPress: () => setOpen(false) },
          offerFormats: false,
        }
      : missing.length > 0
        ? {
            title: 'Rate how it felt first',
            supportingText:
              `${missing.length} exercise${missing.length === 1 ? '' : 's'} ` +
              `${missing.length === 1 ? 'has' : 'have'} sets logged but no difficulty ` +
              `rating: ${missing.map((m) => getPattern(m.patternId)?.name ?? m.patternId).join(', ')}. ` +
              "That rating is what next week's plan is built on.",
            action: { label: 'Take me there', onPress: goToMissing },
            offerFormats: false,
          }
        : {
            title: `Export week ${plan.week}`,
            supportingText: `${logged} exercise${logged === 1 ? '' : 's'} across ${log.days.length} day${
              log.days.length === 1 ? '' : 's'
            }. Hand this back to Claude to get next week's plan.`,
            action: { label: 'Cancel', onPress: () => setOpen(false) },
            offerFormats: true,
          };

  return (
    <>
      <LinkRow title="Export this week's log" sub="As JSON, if the server can't take it" onPress={() => setOpen(true)} />

      <Dialog
        visible={open}
        onDismiss={() => setOpen(false)}
        title={dialog.title}
        supportingText={dialog.supportingText}
        actions={[dialog.action]}>
        {dialog.offerFormats ? (
          <>
            <DialogOption label="Copy JSON" description="Straight to the clipboard, ready to paste into Claude" onPress={onCopy} />
            <DialogOption label="Share file" description={`workout-log-week-${plan.week}.json`} onPress={onShare} />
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
    </>
  );
}

/**
 * A look, drawn small in its own colours and type: a load and a Log set button. It
 * follows the current light/dark, so the three compare like with like, and uses the
 * pull palette so Day colour shows a day's hue rather than its neutral.
 */
function LookCard({
  look,
  scheme,
  selected,
  onPress,
}: {
  look: Look;
  scheme: Scheme;
  selected: boolean;
  onPress: () => void;
}) {
  const { tokens, color, font } = useLook();
  const own = lookTokens(look, scheme, 'pull');
  const p = (slot: Parameters<typeof paint>[0]) => paint(slot, look, scheme, 'pull');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${LOOK_LABELS[look]}. ${LOOK_DESCRIPTIONS[look]}`}
      style={{
        padding: 10,
        gap: 14,
        borderRadius: tokens.rL,
        boxShadow: selected ? `0 0 0 2.5px ${color('ink')}` : `0 0 0 1px ${color('rule')}`,
      }}
      className="flex-row items-center">
      <View
        style={{
          width: 112,
          height: 84,
          padding: 8,
          borderRadius: own.rBtn,
          backgroundColor: p('ground'),
          boxShadow: '0 0 0 1px rgba(127,127,127,0.2)',
        }}
        className="justify-between overflow-hidden">
        <View className="flex-row items-baseline" style={{ gap: 4 }}>
          <Text
            style={{
              ...lookFont(look, 'num', 800, own.numW),
              fontSize: 30,
              lineHeight: 27,
              color: p('ink'),
            }}>
            40
          </Text>
          <Text style={{ ...lookFont(look, 'num', 500), fontSize: 11, color: p('inkMuted') }}>
            × 12
          </Text>
        </View>
        <View
          style={{ height: 22, paddingHorizontal: 8, borderRadius: own.rBtn, backgroundColor: p('action') }}
          className="justify-center">
          <Text style={{ ...lookFont(look, 'text', 700), fontSize: 10, color: p('actionInk') }}>
            Log set
          </Text>
        </View>
      </View>

      <View className="flex-1" style={{ gap: 3 }}>
        <Text style={{ ...font('text', 700), fontSize: 17, color: color('ink') }}>
          {LOOK_LABELS[look]}
        </Text>
        <Text
          style={{ ...font('text', 400), fontSize: 14, lineHeight: 19.6, color: color('inkMuted') }}>
          {LOOK_DESCRIPTIONS[look]}
        </Text>
        {selected ? (
          <Text style={{ ...font('text', 700), fontSize: 13, color: color('ink') }}>Selected</Text>
        ) : null}
      </View>
    </Pressable>
  );
}
