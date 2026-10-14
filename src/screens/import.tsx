import { useNavigation } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { useCheckPlan, usePutPlan, useWeeks } from '@/api/query';
import type { PlanFinding } from '@/api/schema';
import { PageHeader } from '@/components/ui/page-header';
import { readTextFile } from '@/lib/export';
import { classifyPaste, type Paste } from '@/schema/paste';
import type { Plan, ValidationIssue } from '@/schema';
import { weekKind } from '@/store/history';
import { saveFailure } from '@/store/you';
import { useLook } from '@/theme/look';
import { MONO, sepLineStyle } from '@/theme/looks';

/** How many problems or findings are written out before "and n more". */
const SHOWN = 8;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/**
 * Paste a plan: for when the coach can't be reached. The text is checked here (what it
 * is, and whose fix it needs if it isn't a plan) and, when it is one, by the server,
 * which says what it finds before anything changes. Only "Use this plan" stores it, on
 * the server; the phone then takes it from there like any other week.
 */
export default function ImportScreen() {
  const navigation = useNavigation();
  const { tokens, color, font } = useLook();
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

  const secondary = (height: number) => ({
    height,
    paddingHorizontal: 16,
    borderRadius: tokens.rBtn,
    boxShadow: `inset 0 0 0 1.5px ${color('rule')}`,
  });
  const primary = (height: number) => ({ height, borderRadius: tokens.rBtn, backgroundColor: color('action') });

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top', 'bottom']}>
      <PageHeader back="Settings" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 12 }} keyboardShouldPersistTaps="handled">
          <Text
            accessibilityRole="header"
            style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 28, color: color('ink') }}>
            Paste a plan
          </Text>
          <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 21.75, color: color('inkMuted') }}>
            For when the coach can&apos;t be reached. Nothing changes until you&apos;ve seen a preview.
          </Text>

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
              borderRadius: tokens.r,
              backgroundColor: color(tokens.fieldBg),
              // A border, not an inset shadow: Android draws no shadow on a TextInput.
              ...(tokens.chipBd ? { borderWidth: 1, borderColor: color('rule') } : {}),
            }}
          />

          {result == null ? (
            <View style={{ gap: 8 }} className="flex-row">
              <Pressable
                onPress={onPickFile}
                disabled={picking}
                accessibilityRole="button"
                style={{ ...secondary(56), opacity: picking ? 0.5 : 1 }}
                className="items-center justify-center">
                <Text style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>Open a file</Text>
              </Pressable>
              <Pressable
                onPress={onCheck}
                disabled={!text.trim()}
                accessibilityRole="button"
                accessibilityState={{ disabled: !text.trim() }}
                style={{ ...primary(56), flex: 1, opacity: text.trim() ? 1 : 0.5 }}
                className="items-center justify-center">
                <Text style={{ ...font('text', 700), fontSize: 17, color: color('actionInk') }}>Check the plan</Text>
              </Pressable>
            </View>
          ) : null}

          {result?.kind === 'valid' ? <Preview plan={result.plan} check={check} onCancel={back} /> : null}

          {result?.kind === 'cut-short' ? (
            <View style={{ gap: 8 }}>
              <Text accessibilityRole="header" style={{ ...font('text', 700), fontSize: 20, color: color('changed') }}>
                {result.lastDay != null ? `It stops in the middle of Day ${result.lastDay}…` : 'It stops before the first day…'}
              </Text>
              <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 22.5, color: color('ink') }}>
                The plan itself may be fine: copy the whole message again, from the first <Text style={MONO}>{'{'}</Text> to the last{' '}
                <Text style={MONO}>{'}'}</Text>.
              </Text>
              <Pressable onPress={pasteAgain} accessibilityRole="button" style={secondary(52)} className="items-center justify-center">
                <Text style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>Paste again</Text>
              </Pressable>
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
  const { tokens, color, font } = useLook();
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
      <Text accessibilityRole="header" style={{ ...font('text', 700), fontSize: 20, color: color('ink') }}>
        {`Week ${plan.week} · ${weekKind(plan.phase) ?? plan.phase} · ${plural(plan.days.length, 'training day')}`}
      </Text>
      <View>
        {plan.days.map((day) => (
          <View
            key={day.dayNumber}
            style={{ minHeight: 40, ...sepLineStyle(tokens, color('rule')) }}
            className="flex-row items-center">
            <Text style={{ ...font('num', 400), width: 32, fontSize: 15, color: color('inkMuted') }}>{day.dayNumber}</Text>
            <Text numberOfLines={1} style={{ ...font('text', 600), fontSize: 15, color: color('ink') }} className="flex-1">
              {day.label}
            </Text>
            <Text style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>{plural(day.exercises.length, 'exercise')}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: 8, paddingVertical: 12, paddingHorizontal: 14, borderRadius: tokens.r, backgroundColor: color('surfaceStrong') }}>
        {exists ? (
          <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 21.75, color: color('ink') }}>
            {`This replaces Week ${plan.week}'s plan. Anything you logged against it is kept, marked off-plan.`}
          </Text>
        ) : null}
        <Findings check={check} />
      </View>

      {put.error ? (
        <Text accessibilityRole="alert" style={{ ...font('text', 600), fontSize: 15, lineHeight: 22, color: color('changed') }}>
          {saveFailure(put.error)}
        </Text>
      ) : null}

      <View style={{ gap: 8 }} className="flex-row">
        <Pressable
          onPress={onCancel}
          disabled={put.isPending}
          accessibilityRole="button"
          style={{ height: 56, paddingHorizontal: 16, borderRadius: tokens.rBtn, boxShadow: `inset 0 0 0 1.5px ${color('rule')}` }}
          className="items-center justify-center">
          <Text style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={use}
          disabled={!checked || put.isPending}
          accessibilityRole="button"
          accessibilityState={{ disabled: !checked || put.isPending, busy: put.isPending }}
          style={{ height: 56, flex: 1, borderRadius: tokens.rBtn, backgroundColor: color('action'), opacity: checked && !put.isPending ? 1 : 0.5 }}
          className="items-center justify-center">
          <Text style={{ ...font('text', 700), fontSize: 17, color: color('actionInk') }}>{put.isPending ? 'Saving…' : 'Use this plan'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** The server's words about the plan: still being asked, what it found, or why there is no answer. */
function Findings({ check }: { check: ReturnType<typeof useCheckPlan> }) {
  const { color, font } = useLook();
  const text = { ...font('text', 400), fontSize: 15, lineHeight: 21.75, color: color('ink') };

  if (check.isPending) return <Text style={text}>Checking the plan with the server…</Text>;

  if (check.isError) {
    const e = check.error;
    // No answer, or one that isn't the server's: nothing to store it on yet.
    const silent = !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || e.code === 'bad_response';
    return (
      <Text style={text}>
        {silent
          ? "The server can't be reached, so this plan can't be used yet. You can use it once the server is reachable."
          : `The server won't take this plan: ${e.message}`}
      </Text>
    );
  }

  const findings = check.data?.findings ?? [];
  if (findings.length === 0) return <Text style={text}>The server&apos;s checks found nothing to flag.</Text>;
  return (
    <View style={{ gap: 8 }}>
      {findings.slice(0, SHOWN).map((f, i) => (
        <Finding key={i} finding={f} />
      ))}
      {findings.length > SHOWN ? <Text style={text}>{`and ${findings.length - SHOWN} more`}</Text> : null}
    </View>
  );
}

function Finding({ finding }: { finding: PlanFinding }) {
  const { color, font } = useLook();
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ ...MONO, fontSize: 12, color: color('inkMuted') }}>{`${finding.severity} · ${finding.where}`}</Text>
      <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 21.75, color: color('ink') }}>{finding.message}</Text>
    </View>
  );
}

/** A plan that is wrong: its problems by path, and every one of them to send back to the coach. */
function Problems({ issues, onBack }: { issues: ValidationIssue[]; onBack: () => void }) {
  const { tokens, color, font } = useLook();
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
      <Text accessibilityRole="header" style={{ ...font('text', 700), fontSize: 20, color: color('changed') }}>
        The paste is complete, but the plan is wrong
      </Text>
      <Text style={{ ...font('text', 400), fontSize: 15, lineHeight: 21.75, color: color('inkMuted') }}>
        {`${plural(issues.length, 'problem')}. This is the coach's to fix: send these back.`}
      </Text>
      <View>
        {issues.slice(0, SHOWN).map((issue, i) => (
          <View
            key={i}
            style={{ gap: 2, paddingVertical: 8, ...sepLineStyle(tokens, color('rule')) }}>
            <Text style={{ ...MONO, fontSize: 12, color: color('inkMuted') }}>{issue.path}</Text>
            <Text style={{ ...font('text', 400), fontSize: 15, color: color('ink') }}>{issue.message}</Text>
          </View>
        ))}
        {issues.length > SHOWN ? (
          <Text style={{ ...font('text', 400), paddingVertical: 10, fontSize: 15, color: color('inkMuted') }}>
            {`and ${issues.length - SHOWN} more`}
          </Text>
        ) : null}
      </View>
      <View style={{ gap: 8 }} className="flex-row">
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          style={{ height: 52, paddingHorizontal: 16, borderRadius: tokens.rBtn, boxShadow: `inset 0 0 0 1.5px ${color('rule')}` }}
          className="items-center justify-center">
          <Text style={{ ...font('text', 600), fontSize: 15, color: color('ink') }}>Back</Text>
        </Pressable>
        <Pressable
          onPress={copyAll}
          accessibilityRole="button"
          style={{ height: 52, flex: 1, borderRadius: tokens.rBtn, backgroundColor: color('action') }}
          className="items-center justify-center">
          <Text style={{ ...font('text', 700), fontSize: 16, color: color('actionInk') }}>
            {copied ? 'Copied' : `Copy all ${issues.length} for the coach`}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
