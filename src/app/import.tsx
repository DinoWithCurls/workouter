import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Dialog } from '@/components/ui/dialog';
import { getPattern } from '@/data/movement-library';
import { readTextFile } from '@/lib/export';
import { ParseFailure, Plan, parsePlan, ValidationIssue } from '@/schema';
import { useStore, useStoreActions } from '@/store/store';
import { makeStyles, useTheme } from '@/theme/use-theme';

type Stage =
  | { kind: 'empty' }
  | { kind: 'invalid'; reason: ParseFailure; issues: ValidationIssue[] }
  | { kind: 'valid'; plan: Plan };

/** Long enough that typing doesn't re-parse the whole document per character. */
const PARSE_DEBOUNCE_MS = 200;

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
          "kneeCaution": false,
          "notes": ""
        }
      ]
    }
  ]
}`;

export default function ImportScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const { weeks } = useStore();
  const { importPlan } = useStoreActions();

  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<Stage>({ kind: 'empty' });
  const [busy, setBusy] = useState(false);
  const [showFormat, setShowFormat] = useState(false);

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
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setParsed({ kind: 'valid', plan: result.value });
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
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
    const clip = await Clipboard.getStringAsync();
    if (clip) setText(clip);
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
    if (stage.kind !== 'valid') return;
    await importPlan(stage.plan);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    clear();
    router.push('/');
  };

  const valid = stage.kind === 'valid';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Import a plan</Text>
              <Text style={styles.subtitle}>Paste the JSON Claude gave you, or open the file.</Text>
            </View>

            <Pressable
              onPress={() => setShowFormat(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="What format does a plan need to be in?"
              style={styles.info}>
              <Text style={styles.infoGlyph}>i</Text>
            </Pressable>
          </View>

          <View style={styles.sourceRow}>
            <SourceButton label="Paste" hint="from clipboard" onPress={onPasteFromClipboard} />
            <SourceButton label="Open file" hint=".json" onPress={onPickFile} disabled={busy} />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>OR PASTE THE JSON HERE</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={'{\n  "week": 1,\n  "phase": "ease",\n  ...\n}'}
              placeholderTextColor={colors.outline}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              style={[
                styles.input,
                stage.kind === 'invalid' && styles.inputInvalid,
                valid && styles.inputValid,
              ]}
            />
          </View>

          {stage.kind === 'valid' ? <PlanPreview plan={stage.plan} known={weeks} /> : null}
          {stage.kind === 'invalid' ? (
            <IssueList reason={stage.reason} issues={stage.issues} />
          ) : null}

          <View style={styles.footer}>
            {stage.kind !== 'empty' ? (
              <Pressable
                onPress={clear}
                accessibilityRole="button"
                style={styles.clear}>
                <Text style={styles.clearLabel}>Clear</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={onImport}
              disabled={!valid}
              accessibilityRole="button"
              style={[styles.primaryButton, valid ? styles.primaryOn : styles.primaryOff]}>
              <Text style={valid ? styles.primaryLabelOn : styles.primaryLabelOff}>
                {valid ? `Import week ${stage.plan.week}` : 'Import plan'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Dialog
        visible={showFormat}
        onDismiss={() => setShowFormat(false)}
        title="Expected format"
        supportingText="A plan is JSON with exactly 5 days, numbered 1 to 5. Each exercise names a patternId from the movement library."
        actions={[{ label: 'Got it', onPress: () => setShowFormat(false) }]}>
        <ScrollView
          style={styles.exampleBox}
          nestedScrollEnabled
          showsVerticalScrollIndicator
          contentContainerStyle={styles.examplePad}>
          <Text style={styles.example}>{EXAMPLE}</Text>
        </ScrollView>

        <Text style={styles.formatNote}>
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
  const styles = useStyles();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[styles.source, disabled && styles.sourceDisabled]}>
      <Text style={styles.sourceLabel}>{label}</Text>
      <Text style={styles.sourceHint}>{hint}</Text>
    </Pressable>
  );
}

/** What you're about to import, before it overwrites anything. */
function PlanPreview({ plan, known }: { plan: Plan; known: number[] }) {
  const styles = useStyles();

  const totalExercises = plan.days.reduce((n, d) => n + d.exercises.length, 0);
  const kneeFlagged = plan.days
    .flatMap((d) => d.exercises)
    .filter((e) => e.kneeCaution)
    .map((e) => getPattern(e.patternId)?.name ?? e.patternId);
  const overwrites = known.includes(plan.week);

  return (
    <View style={styles.card}>
      <View style={styles.previewHead}>
        <Text style={styles.previewTitle}>
          Week {plan.week} · {plan.phase}
        </Text>
        <Text style={styles.validBadge}>✓ VALID</Text>
      </View>

      <Text style={styles.previewMeta}>
        {plan.days.length} days · {totalExercises} exercises · generated {plan.generatedAt}
      </Text>

      <View style={styles.previewDays}>
        {plan.days.map((day) => (
          <View key={day.dayNumber} style={styles.previewRow}>
            <Text style={styles.previewDay} numberOfLines={1}>
              Day {day.dayNumber} · {day.label}
            </Text>
            <Text style={styles.previewCount}>{day.exercises.length}</Text>
          </View>
        ))}
      </View>

      {kneeFlagged.length ? (
        <Text style={styles.warning}>⚠ Knee caution on {kneeFlagged.join(', ')}</Text>
      ) : null}

      {overwrites ? (
        <Text style={styles.warning}>
          ⚠ You already have a week {plan.week}. Importing replaces its plan — anything you logged
          against it is kept.
        </Text>
      ) : null}
    </View>
  );
}

function IssueList({ reason, issues }: { reason: ParseFailure; issues: ValidationIssue[] }) {
  const styles = useStyles();

  // Malformed text isn't worth itemising — a JSON parser's complaint about a
  // truncated paste ("Unexpected end of input") tells you nothing useful. A schema
  // mismatch is different: there, naming the field is the whole point.
  const shown = reason === 'malformed' ? [] : issues.slice(0, 8);

  return (
    <View style={[styles.card, styles.errorCard]}>
      <View style={styles.errorHead}>
        <Text style={styles.previewTitle}>Incorrect format</Text>
        <Text style={styles.previewMeta}>
          {reason === 'malformed'
            ? "That isn't valid JSON — the paste may have been cut short. Nothing was imported."
            : 'The JSON is valid, but these fields are wrong. Nothing was imported.'}
        </Text>
      </View>

      {shown.length ? (
        <View style={styles.issues}>
          {shown.map((issue, i) => (
            <View key={i} style={styles.issue}>
              <View style={styles.pathChip}>
                <Text style={styles.pathText}>{issue.path}</Text>
              </View>
              <Text style={styles.issueMessage}>{issue.message}</Text>
            </View>
          ))}

          {issues.length > shown.length ? (
            <Text style={styles.previewMeta}>…and {issues.length - shown.length} more.</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const mono = Platform.select({ android: 'monospace', default: 'Menlo' });

const useStyles = makeStyles(({ colors, shape, spacing, type }) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 64, gap: spacing.lg },

  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  headerText: { flex: 1, gap: 4 },
  title: { ...type.headlineSmall, color: colors.onSurface },
  subtitle: { ...type.bodyMedium, color: colors.onSurfaceVariant },
  info: {
    width: 40,
    height: 40,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoGlyph: { ...type.titleMedium, color: colors.primary },

  sourceRow: { flexDirection: 'row', gap: 8 },
  source: {
    flex: 1,
    padding: 16,
    gap: 2,
    borderWidth: 1,
    borderRadius: shape.lg,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLow,
  },
  sourceDisabled: { opacity: 0.5 },
  sourceLabel: { ...type.titleSmall, color: colors.onSurface },
  sourceHint: { ...type.bodySmall, color: colors.onSurfaceVariant },

  inputGroup: { gap: spacing.sm },
  inputLabel: { ...type.labelSmall, color: colors.onSurfaceVariant },
  input: {
    ...type.bodySmall,
    minHeight: 160,
    padding: 16,
    textAlignVertical: 'top',
    fontFamily: mono,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: shape.lg,
    color: colors.onSurface,
    backgroundColor: colors.surfaceContainer,
  },
  inputValid: { borderColor: colors.primary },
  inputInvalid: { borderColor: colors.error },

  card: {
    padding: 16,
    gap: spacing.md,
    borderRadius: shape.xl,
    backgroundColor: colors.surfaceContainer,
  },
  errorCard: { borderLeftWidth: 4, borderLeftColor: colors.error },
  errorHead: { gap: 2 },

  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewTitle: { ...type.titleMedium, color: colors.onSurface },
  previewMeta: { ...type.bodySmall, color: colors.onSurfaceVariant },
  validBadge: { ...type.labelSmall, color: colors.primary },
  previewDays: { gap: 2 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewDay: { ...type.bodyMedium, color: colors.onSurface, flex: 1 },
  previewCount: { ...type.bodySmall, color: colors.onSurfaceVariant },
  warning: { ...type.bodySmall, color: colors.tertiary },

  issues: { gap: spacing.sm },
  issue: { gap: 4 },
  pathChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: shape.xs,
    backgroundColor: colors.errorContainer,
  },
  pathText: { ...type.labelSmall, fontFamily: mono, color: colors.onErrorContainer },
  issueMessage: { ...type.bodyMedium, color: colors.onSurface },

  exampleBox: { maxHeight: 240, borderRadius: shape.md, backgroundColor: colors.surfaceContainerLowest },
  examplePad: { padding: 12 },
  example: { ...type.bodySmall, fontFamily: mono, color: colors.onSurfaceVariant },
  formatNote: { ...type.bodySmall, color: colors.onSurfaceVariant },

  footer: { flexDirection: 'row', gap: 8 },
  clear: {
    height: 56,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearLabel: { ...type.labelLarge, color: colors.onSurfaceVariant },
  primaryButton: {
    flex: 1,
    height: 56,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryOn: { backgroundColor: colors.primary },
  primaryOff: { backgroundColor: colors.surfaceContainerHighest },
  primaryLabelOn: { ...type.labelLarge, color: colors.onPrimary },
  primaryLabelOff: { ...type.labelLarge, color: colors.outline },
}));
