import { useNavigation } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useRef, useState } from 'react';
import { type AccessibilityState, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { useCheckPlan, usePutPlan, useWeeks } from '@/api/query';
import type { PlanFinding } from '@/api/schema';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { ThemedText } from '@/components/ui/themed-text';
import { readTextFile } from '@/lib/export';
import { classifyPaste, type Paste } from '@/schema/paste';
import type { Plan, ValidationIssue } from '@/schema';
import { weekKind } from '@/store/history';
import { saveFailure } from '@/store/you';
import { useLook } from '@/theme/look';
import { MONO, dividerStyle } from '@/theme/looks';

/** How many problems or findings are written out before "and n more". */
const SHOWN = 8;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

const BODY = { size: 15, tone: 'ink', style: { lineHeight: 21.75 } } as const;

/**
 * Paste a plan: for when the coach can't be reached. The text is checked here (what it
 * is, and whose fix it needs if it isn't a plan) and, when it is one, by the server,
 * which says what it finds before anything changes. Only "Use this plan" stores it, on
 * the server; the phone then takes it from there like any other week.
 */
export default function PasteAPlanScreen() {
  const navigation = useNavigation();
  const { tokens, color } = useLook();
  const input = useRef<TextInput>(null);
  const [text, setText] = useState('');
  const [result, setResult] = useState<Paste | null>(null);
  const [picking, setPicking] = useState(false);
  const check = useCheckPlan();

  const edit = (next: string) => {
    setText(next);
    setResult(null);
    check.reset();
  };

  const onCheck = () => {
    const found = classifyPaste(text);
    setResult(found);
    if (found.kind === 'valid') check.mutate(found.plan);
  };

  const back = () => {
    setResult(null);
    check.reset();
  };

  const pasteAgain = () => {
    edit('');
    input.current?.focus();
  };

  const onPickFile = async () => {
    setPicking(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!picked.canceled) edit(await readTextFile(picked.assets[0].uri));
    } catch (e) {
      setResult({ kind: 'wrong', issues: [{ path: '(file)', message: `Couldn't read that file: ${(e as Error).message}` }] });
    } finally {
      setPicking(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top', 'bottom']}>
      <PageHeader back="Settings" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 12 }} keyboardShouldPersistTaps="handled">
          <ThemedText accessibilityRole="header" weight={tokens.titleWeight} size={28} tone="ink">
            Paste a plan
          </ThemedText>
          <ThemedText {...BODY} tone="inkMuted">
            For when the coach can&apos;t be reached. Nothing changes until you&apos;ve seen a preview.
          </ThemedText>

          <TextInput
            ref={input}
            value={text}
            onChangeText={edit}
            accessibilityLabel="The plan, as JSON"
            multiline
            numberOfLines={7}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            style={{
              ...MONO,
              minHeight: 7 * 19.5 + 24,
              padding: 12,
              fontSize: 13,
              lineHeight: 19.5,
              textAlignVertical: 'top',
              color: color('ink'),
              borderRadius: tokens.radius,
              backgroundColor: color(tokens.fieldBg),
              // A border, not an inset shadow: Android draws no shadow on a TextInput.
              ...(tokens.chipOutline ? { borderWidth: 1, borderColor: color('rule') } : {}),
            }}
          />

          {result == null ? (
            <Pair
              back={{ label: 'Open a file', onPress: onPickFile, disabled: picking }}
              go={{ label: 'Check the plan', onPress: onCheck, disabled: !text.trim() }}
            />
          ) : null}

          {result?.kind === 'valid' ? <Preview plan={result.plan} check={check} onCancel={back} /> : null}

          {result?.kind === 'cut-short' ? (
            <View style={{ gap: 8 }}>
              <ThemedText accessibilityRole="header" weight={700} size={20} tone="changed">
                {result.lastDay != null ? `It stops in the middle of Day ${result.lastDay}…` : 'It stops before the first day…'}
              </ThemedText>
              <ThemedText size={15} tone="ink" style={{ lineHeight: 22.5 }}>
                The plan itself may be fine: copy the whole message again, from the first <Text style={MONO}>{'{'}</Text> to the last{' '}
                <Text style={MONO}>{'}'}</Text>.
              </ThemedText>
              <Button variant="outline" label="Paste again" onPress={pasteAgain} height={52} style={{ paddingHorizontal: 16 }} />
            </View>
          ) : null}

          {result?.kind === 'wrong' ? <Problems issues={result.issues} onBack={back} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * The plan as it will be, and what the server says about it. It can be used once the
 * server has checked it: with no answer, or a refusal, there is nothing to store it on.
 */
function Preview({ plan, check, onCancel }: { plan: Plan; check: ReturnType<typeof useCheckPlan>; onCancel: () => void }) {
  const navigation = useNavigation();
  const { tokens, color } = useLook();
  const weeks = useWeeks();
  const put = usePutPlan();

  const exists = weeks.data?.weeks.some((w) => w.week === plan.week) ?? false;
  const checked = check.isSuccess;

  const use = async () => {
    try {
      await put.mutateAsync(plan);
      navigation.navigate('Tabs', { screen: 'Week' });
    } catch {
      // Shown from `put.error`; the phone's plan is as it was.
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <ThemedText accessibilityRole="header" weight={700} size={20} tone="ink">
        {`Week ${plan.week} · ${weekKind(plan.phase) ?? plan.phase} · ${plural(plan.days.length, 'training day')}`}
      </ThemedText>
      <View>
        {plan.days.map((day) => (
          <View
            key={day.dayNumber}
            style={{ minHeight: 40, ...dividerStyle(tokens, color('rule')) }}
            className="flex-row items-center">
            <ThemedText num size={15} tone="inkMuted" style={{ width: 32 }}>{day.dayNumber}</ThemedText>
            <ThemedText numberOfLines={1} weight={600} size={15} tone="ink" className="flex-1">
              {day.label}
            </ThemedText>
            <ThemedText size={15} tone="inkMuted">{plural(day.exercises.length, 'exercise')}</ThemedText>
          </View>
        ))}
      </View>

      <View style={{ gap: 8, paddingVertical: 12, paddingHorizontal: 14, borderRadius: tokens.radius, backgroundColor: color('surfaceStrong') }}>
        {exists ? (
          <ThemedText {...BODY}>{`This replaces Week ${plan.week}'s plan. Anything you logged against it is kept, marked off-plan.`}</ThemedText>
        ) : null}
        <Findings check={check} />
      </View>

      {put.error ? (
        <ThemedText accessibilityRole="alert" weight={600} size={15} tone="changed" style={{ lineHeight: 22 }}>
          {saveFailure(put.error)}
        </ThemedText>
      ) : null}

      <Pair
        back={{ label: 'Cancel', onPress: onCancel, disabled: put.isPending }}
        go={{
          label: put.isPending ? 'Saving…' : 'Use this plan',
          onPress: use,
          disabled: !checked || put.isPending,
          accessibilityState: { busy: put.isPending },
        }}
      />
    </View>
  );
}

/** The server's words about the plan: still being asked, what it found, or why there is no answer. */
function Findings({ check }: { check: ReturnType<typeof useCheckPlan> }) {
  if (check.isPending) return <ThemedText {...BODY}>Checking the plan with the server…</ThemedText>;

  if (check.isError) {
    const e = check.error;
    // No answer, or one that isn't the server's: nothing to store it on yet.
    const silent = !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || e.code === 'bad_response';
    return (
      <ThemedText {...BODY}>
        {silent
          ? "The server can't be reached, so this plan can't be used yet. You can use it once the server is reachable."
          : `The server won't take this plan: ${e.message}`}
      </ThemedText>
    );
  }

  const findings = check.data?.findings ?? [];
  if (findings.length === 0) return <ThemedText {...BODY}>The server&apos;s checks found nothing to flag.</ThemedText>;
  return (
    <View style={{ gap: 8 }}>
      {findings.slice(0, SHOWN).map((f, i) => (
        <Finding key={i} finding={f} />
      ))}
      {findings.length > SHOWN ? <ThemedText {...BODY}>{`and ${findings.length - SHOWN} more`}</ThemedText> : null}
    </View>
  );
}

function Finding({ finding }: { finding: PlanFinding }) {
  const { color } = useLook();
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ ...MONO, fontSize: 12, color: color('inkMuted') }}>{`${finding.severity} · ${finding.where}`}</Text>
      <ThemedText {...BODY}>{finding.message}</ThemedText>
    </View>
  );
}

/** A plan that is wrong: its problems by path, and every one of them to send back to the coach. */
function Problems({ issues, onBack }: { issues: ValidationIssue[]; onBack: () => void }) {
  const { tokens, color } = useLook();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copyAll = async () => {
    await Clipboard.setStringAsync(issues.map((i) => `${i.path}: ${i.message}`).join('\n'));
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 3000);
  };

  return (
    <View style={{ gap: 8 }}>
      <ThemedText accessibilityRole="header" weight={700} size={20} tone="changed">
        The paste is complete, but the plan is wrong
      </ThemedText>
      <ThemedText {...BODY} tone="inkMuted">{`${plural(issues.length, 'problem')}. This is the coach's to fix: send these back.`}</ThemedText>
      <View>
        {issues.slice(0, SHOWN).map((issue, i) => (
          <View
            key={i}
            style={{ gap: 2, paddingVertical: 8, ...dividerStyle(tokens, color('rule')) }}>
            <Text style={{ ...MONO, fontSize: 12, color: color('inkMuted') }}>{issue.path}</Text>
            <ThemedText size={15} tone="ink">{issue.message}</ThemedText>
          </View>
        ))}
        {issues.length > SHOWN ? (
          <ThemedText size={15} tone="inkMuted" style={{ paddingVertical: 10 }}>{`and ${issues.length - SHOWN} more`}</ThemedText>
        ) : null}
      </View>
      <Pair
        back={{ label: 'Back', onPress: onBack }}
        go={{ label: copied ? 'Copied' : `Copy all ${issues.length} for the coach`, onPress: copyAll }}
      />
    </View>
  );
}

type PairButton = { label: string; onPress: () => void; disabled?: boolean; accessibilityState?: AccessibilityState };

/** The quieter way back, and the way on across the rest. */
function Pair({ back, go }: { back: PairButton; go: PairButton }) {
  return (
    <View style={{ gap: 8 }} className="flex-row">
      <Button variant="outline" kind="back" {...back} />
      <Button variant="primary" kind="main" {...go} className="flex-1" />
    </View>
  );
}
