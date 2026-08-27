import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Dialog } from '@/components/ui/dialog';
import { hitSlopTo } from '@/components/ui/hit-slop';
import { ROUND_ICON_SCALE } from '@/components/ui/type-scale';
import { RackPanel } from '@/components/ui/rack';
import { readTextFile } from '@/lib/export';
import { ParseFailure, Plan, parsePlan, ValidationIssue } from '@/schema';
import { useStore, useStoreActions } from '@/store/store';
import { useColourway } from '@/theme/colourway';
import { paletteColor } from '@/theme/palettes';

type Stage =
  | { kind: 'empty' }
  | { kind: 'invalid'; reason: ParseFailure; issues: ValidationIssue[] }
  | { kind: 'valid'; plan: Plan };

/** Long enough that typing doesn't re-parse the whole document per character. */
const PARSE_DEBOUNCE_MS = 200;

const mono = Platform.select({ android: 'monospace', default: 'Menlo' });

const EXAMPLE = `{
  "week": 1,
  "phase": "ease",
  "generatedAt": "2026-07-13",
  "coachNotes": "…",
  "days": [
    {
      "dayNumber": 1,
      "label": "Shoulders & Traps",
      "exercises": [
        {
          "patternId": "lateral_raise",
          "targetSets": 3,
          "targetReps": "12-15",
          "targetWeightKg": 5,
          "restSeconds": 60,
          "notes": ""
        }
      ]
    }
  ]
}`;

export default function ImportScreen() {
  const navigation = useNavigation();
  const { weeks } = useStore();
  const { importPlan } = useStoreActions();
  const { colourway, scheme } = useColourway();

  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<Stage>({ kind: 'empty' });
  const [busy, setBusy] = useState(false);
  const [showFormat, setShowFormat] = useState(false);
  const { height: windowHeight } = useWindowDimensions();

  // An empty box is empty — that's derived from the text, not a third thing to
  // keep in sync with it.
  const stage: Stage = text.trim() ? parsed : { kind: 'empty' };

  /**
   * Parsing is separate from importing. A plan is checked and shown back to you
   * first — week, phase, days, exercise count — so you can see what you're about to
   * overwrite instead of finding out afterwards.
   *
   * Debounced: a plan is a few thousand characters, and validating the whole
   * document on every keystroke is work you can feel.
   */
  useEffect(() => {
    if (!text.trim()) return;

    const timer = setTimeout(() => {
      const result = parsePlan(text);
      if (result.ok) {
        setParsed({ kind: 'valid', plan: result.value });
      } else {
        setParsed({ kind: 'invalid', reason: result.reason, issues: result.issues });
      }
    }, PARSE_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [text]);

  const clear = () => {
    setText('');
    setParsed({ kind: 'empty' });
  };

  const onPasteFromClipboard = async () => {
    try {
      const clip = await Clipboard.getStringAsync();
      if (clip) setText(clip);
    } catch (e) {
      setParsed({
        kind: 'invalid',
        reason: 'malformed',
        issues: [{ path: '(clipboard)', message: `couldn't read the clipboard — ${(e as Error).message}` }],
      });
    }
  };

  const onPickFile = async () => {
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      setText(await readTextFile(result.assets[0].uri));
    } catch (e) {
      setParsed({
        kind: 'invalid',
        reason: 'malformed',
        issues: [{ path: '(file)', message: `couldn't read that file — ${(e as Error).message}` }],
      });
    } finally {
      setBusy(false);
    }
  };

  const onImport = async () => {
    if (stage.kind !== 'valid' || busy) return;
    // `busy` also guards the double-tap: importing twice races two writes of the
    // same week index against each other for no gain.
    setBusy(true);
    try {
      await importPlan(stage.plan);
      clear();
      navigation.navigate('ThisWeek');
    } catch (e) {
      setParsed({
        kind: 'invalid',
        reason: 'malformed',
        issues: [{ path: '(storage)', message: `couldn't save that plan — ${(e as Error).message}` }],
      });
    } finally {
      setBusy(false);
    }
  };

  const valid = stage.kind === 'valid';

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 64, gap: 16 }}
          keyboardShouldPersistTaps="handled">
          <View className="flex-row items-start gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-3xl font-black text-ink">Import a plan</Text>
              <Text className="text-sm font-medium text-ink/60">
                Paste the JSON Claude gave you, or open the file.
              </Text>
            </View>

            <Pressable
              onPress={() => setShowFormat(true)}
              hitSlop={hitSlopTo(40)}
              accessibilityRole="button"
              accessibilityLabel="What format does a plan need to be in?"
              className="h-10 w-10 items-center justify-center rounded-full border-[3px] border-ink bg-chip">
              {/* A circle that grows on one axis stops being a circle. */}
              <Text className="font-black text-ink" maxFontSizeMultiplier={ROUND_ICON_SCALE}>
                i
              </Text>
            </Pressable>
          </View>

          <View className="flex-row gap-2">
            <SourceButton label="Paste" hint="from clipboard" onPress={onPasteFromClipboard} />
            <SourceButton label="Open file" hint=".json" onPress={onPickFile} disabled={busy} />
          </View>

          <View className="gap-2">
            <Text className="text-[11px] font-bold tracking-wider text-ink/50">
              OR PASTE THE JSON HERE
            </Text>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={'{\n  "week": 1,\n  "phase": "ease",\n  ...\n}'}
              placeholderTextColor={paletteColor(colourway, scheme, 'mark')}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              // The border carries the parse result, which is why it is a colour
              // change on the thing you are typing into rather than a message
              // somewhere else on the screen.
              className={`min-h-40 rounded-control border-[3px] p-4 text-xs text-ink ${
                stage.kind === 'invalid'
                  ? 'border-action bg-surface'
                  : valid
                    ? 'border-state bg-surface'
                    : 'border-ink bg-surface'
              }`}
              style={{ fontFamily: mono, textAlignVertical: 'top' }}
            />
          </View>

          {stage.kind === 'valid' ? <PlanPreview plan={stage.plan} known={weeks} /> : null}
          {stage.kind === 'invalid' ? (
            <IssueList reason={stage.reason} issues={stage.issues} />
          ) : null}

          <View className="flex-row gap-2">
            {stage.kind !== 'empty' ? (
              <Pressable
                onPress={clear}
                accessibilityRole="button"
                className="min-h-14 items-center justify-center rounded-control border-[3px] border-ink bg-chip px-6 py-3">
                <Text className="text-xs font-black tracking-wide text-ink">CLEAR</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={onImport}
              disabled={!valid || busy}
              accessibilityRole="button"
              className={`min-h-14 flex-1 items-center justify-center rounded-control border-[3px] border-ink py-3 ${
                valid ? 'bg-action' : 'bg-chip opacity-50'
              }`}>
              <Text
                className={`text-sm font-black tracking-wide ${
                  valid ? 'text-action-ink' : 'text-ink/60'
                }`}>
                {valid ? `IMPORT WEEK ${stage.plan.week}` : 'IMPORT PLAN'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Dialog
        visible={showFormat}
        onDismiss={() => setShowFormat(false)}
        title="Expected format"
        supportingText="A plan is JSON with one or more days, numbered 1 to N with no gaps. Each exercise names a patternId from the movement library."
        actions={[{ label: 'Got it', onPress: () => setShowFormat(false) }]}>
        {/* A share of the screen rather than 240dp. The dialog around it is already
            capped at 85% of the screen, so a fixed number here was the one part of
            this stack that did not know how tall the phone was. */}
        <ScrollView
          style={{ maxHeight: windowHeight * 0.3 }}
          className="rounded-control border-[2.5px] border-ink bg-chip"
          nestedScrollEnabled
          showsVerticalScrollIndicator
          contentContainerStyle={{ padding: 12 }}>
          <Text className="text-xs text-ink/70" style={{ fontFamily: mono }}>
            {EXAMPLE}
          </Text>
        </ScrollView>

        <Text className="text-xs font-medium text-ink/60">
          targetWeightKg may be null for bodyweight and cardio work. targetReps is text, so
          &quot;12-15&quot;, &quot;10&quot; and &quot;45s&quot; are all fine.
        </Text>
      </Dialog>
    </SafeAreaView>
  );
}

function SourceButton({
  label,
  hint,
  onPress,
  disabled,
}: {
  label: string;
  hint: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      className={`flex-1 gap-0.5 rounded-control border-[3px] border-ink bg-surface p-4 ${
        disabled ? 'opacity-50' : ''
      }`}>
      <Text className="font-black text-ink">{label}</Text>
      <Text className="text-[11px] font-bold text-ink/50">{hint}</Text>
    </Pressable>
  );
}

/** What you're about to import, before it overwrites anything. */
function PlanPreview({ plan, known }: { plan: Plan; known: number[] }) {
  const totalExercises = plan.days.reduce((n, d) => n + d.exercises.length, 0);
  const overwrites = known.includes(plan.week);

  return (
    <RackPanel className="gap-3 p-4" offset={3}>
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-black text-ink">
          Week {plan.week} · {plan.phase}
        </Text>
        <View className="rounded-full border-[2.5px] border-ink bg-state px-2 py-0.5">
          <Text className="text-[10px] font-black tracking-wider text-ink">✓ VALID</Text>
        </View>
      </View>

      <Text className="text-xs font-medium text-ink/60">
        {plan.days.length} days · {totalExercises} exercises · generated {plan.generatedAt}
      </Text>

      <View className="gap-0.5">
        {plan.days.map((day) => (
          <View key={day.dayNumber} className="flex-row items-center gap-2">
            <Text className="flex-1 text-sm font-medium text-ink" numberOfLines={1}>
              Day {day.dayNumber} · {day.label}
            </Text>
            <Text className="text-xs font-bold text-ink/50">{day.exercises.length}</Text>
          </View>
        ))}
      </View>

      {overwrites ? (
        <Text className="text-xs font-bold text-action">
          ⚠ You already have a week {plan.week}. Importing replaces its plan — anything you logged
          against it is kept.
        </Text>
      ) : null}
    </RackPanel>
  );
}

function IssueList({ reason, issues }: { reason: ParseFailure; issues: ValidationIssue[] }) {
  // Malformed text isn't worth itemising — a JSON parser's complaint about a
  // truncated paste ("Unexpected end of input") tells you nothing useful. A schema
  // mismatch is different: there, naming the field is the whole point.
  const shown = reason === 'malformed' ? [] : issues.slice(0, 8);

  return (
    <RackPanel className="gap-3 border-l-[10px] p-4" offset={3}>
      <View className="gap-0.5">
        <Text className="text-lg font-black text-ink">Incorrect format</Text>
        <Text className="text-xs font-medium text-ink/60">
          {reason === 'malformed'
            ? "That isn't valid JSON — the paste may have been cut short. Nothing was imported."
            : 'The JSON is valid, but these fields are wrong. Nothing was imported.'}
        </Text>
      </View>

      {shown.length ? (
        <View className="gap-2">
          {shown.map((issue, i) => (
            <View key={i} className="gap-1">
              <View className="self-start rounded border-[2px] border-ink bg-action px-1.5 py-0.5">
                <Text className="text-[10px] font-bold text-action-ink" style={{ fontFamily: mono }}>
                  {issue.path}
                </Text>
              </View>
              <Text className="text-sm font-medium text-ink">{issue.message}</Text>
            </View>
          ))}

          {issues.length > shown.length ? (
            <Text className="text-xs font-medium text-ink/60">
              …and {issues.length - shown.length} more.
            </Text>
          ) : null}
        </View>
      ) : null}
    </RackPanel>
  );
}
