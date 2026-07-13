import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getPattern } from '@/data/movement-library';
import { readTextFile } from '@/lib/export';
import { Plan, parsePlan, ValidationIssue } from '@/schema';
import { useStore } from '@/store/store';
import { useTheme } from '@/theme/use-theme';

type Stage =
  | { kind: 'empty' }
  | { kind: 'invalid'; issues: ValidationIssue[] }
  | { kind: 'valid'; plan: Plan };

export default function ImportScreen() {
  const { colors, shape, spacing, type } = useTheme();
  const router = useRouter();
  const { importPlan, weeks } = useStore();

  const [text, setText] = useState('');
  const [stage, setStage] = useState<Stage>({ kind: 'empty' });
  const [busy, setBusy] = useState(false);

  /**
   * Parsing is separate from importing. A plan is checked and shown back to you
   * first — week, phase, days, exercise count — so you can see what you're about
   * to overwrite instead of finding out afterwards.
   */
  const check = (raw: string) => {
    setText(raw);

    if (!raw.trim()) {
      setStage({ kind: 'empty' });
      return;
    }

    const result = parsePlan(raw);
    if (result.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStage({ kind: 'valid', plan: result.value });
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setStage({ kind: 'invalid', issues: result.issues });
    }
  };

  const onPasteFromClipboard = async () => {
    const clip = await Clipboard.getStringAsync();
    if (clip) check(clip);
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
      check(await readTextFile(result.assets[0].uri));
    } catch (e) {
      setStage({
        kind: 'invalid',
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
    setText('');
    setStage({ kind: 'empty' });
    router.push('/');
  };

  const reset = () => {
    setText('');
    setStage({ kind: 'empty' });
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { gap: spacing.lg }]}
          keyboardShouldPersistTaps="handled">
          <View style={{ gap: 4 }}>
            <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>
              STEP 1 · GET A PLAN FROM CLAUDE
            </Text>
            <Text style={[type.headlineSmall, { color: colors.onSurface }]}>Import a plan</Text>
            <Text style={[type.bodyMedium, { color: colors.onSurfaceVariant }]}>
              Ask Claude for this week&apos;s workout. Bring the JSON here.
            </Text>
          </View>

          <View style={styles.sourceRow}>
            <SourceButton label="Paste" hint="from clipboard" onPress={onPasteFromClipboard} />
            <SourceButton label="Open file" hint=".json" onPress={onPickFile} disabled={busy} />
          </View>

          <View style={{ gap: spacing.sm }}>
            <Text style={[type.labelSmall, { color: colors.onSurfaceVariant }]}>
              OR PASTE THE JSON HERE
            </Text>
            <TextInput
              value={text}
              onChangeText={check}
              placeholder={'{\n  "week": 1,\n  "phase": "ease",\n  ...\n}'}
              placeholderTextColor={colors.outline}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              style={[
                styles.input,
                type.bodySmall,
                {
                  color: colors.onSurface,
                  backgroundColor: colors.surfaceContainer,
                  borderRadius: shape.lg,
                  borderColor:
                    stage.kind === 'invalid'
                      ? colors.error
                      : stage.kind === 'valid'
                        ? colors.primary
                        : 'transparent',
                },
              ]}
            />
          </View>

          {stage.kind === 'valid' ? <PlanPreview plan={stage.plan} known={weeks} /> : null}
          {stage.kind === 'invalid' ? <IssueList issues={stage.issues} /> : null}

          <View style={styles.footer}>
            {stage.kind !== 'empty' ? (
              <Pressable
                onPress={reset}
                style={[styles.clear, { borderColor: colors.outline, borderRadius: shape.full }]}>
                <Text style={[type.labelLarge, { color: colors.onSurfaceVariant }]}>Clear</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={onImport}
              disabled={stage.kind !== 'valid'}
              style={[
                styles.primaryButton,
                {
                  backgroundColor:
                    stage.kind === 'valid' ? colors.primary : colors.surfaceContainerHighest,
                },
              ]}>
              <Text
                style={[
                  type.labelLarge,
                  {
                    color: stage.kind === 'valid' ? colors.onPrimary : colors.outline,
                  },
                ]}>
                {stage.kind === 'valid' ? `Import week ${stage.plan.week}` : 'Import plan'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  const { colors, shape, type } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.source,
        {
          borderRadius: shape.lg,
          borderColor: colors.outlineVariant,
          backgroundColor: pressed ? colors.surfaceContainerHigh : colors.surfaceContainerLow,
          opacity: disabled ? 0.5 : 1,
        },
      ]}>
      <Text style={[type.titleSmall, { color: colors.onSurface }]}>{label}</Text>
      <Text style={[type.bodySmall, { color: colors.onSurfaceVariant }]}>{hint}</Text>
    </Pressable>
  );
}

/** What you're about to import, before it overwrites anything. */
function PlanPreview({ plan, known }: { plan: Plan; known: number[] }) {
  const { colors, shape, spacing, type } = useTheme();

  const totalExercises = plan.days.reduce((n, d) => n + d.exercises.length, 0);
  const kneeFlagged = plan.days
    .flatMap((d) => d.exercises)
    .filter((e) => e.kneeCaution)
    .map((e) => getPattern(e.patternId)?.name ?? e.patternId);
  const overwrites = known.includes(plan.week);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surfaceContainer, borderRadius: shape.xl, gap: spacing.md },
      ]}>
      <View style={styles.previewHead}>
        <Text style={[type.titleMedium, { color: colors.onSurface }]}>
          Week {plan.week} · {plan.phase}
        </Text>
        <Text style={[type.labelSmall, { color: colors.primary }]}>✓ VALID</Text>
      </View>

      <Text style={[type.bodySmall, { color: colors.onSurfaceVariant }]}>
        {plan.days.length} days · {totalExercises} exercises · generated {plan.generatedAt}
      </Text>

      <View style={{ gap: 2 }}>
        {plan.days.map((day) => (
          <View key={day.dayNumber} style={styles.previewRow}>
            <Text style={[type.bodyMedium, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>
              Day {day.dayNumber} · {day.label}
            </Text>
            <Text style={[type.bodySmall, { color: colors.onSurfaceVariant }]}>
              {day.exercises.length}
            </Text>
          </View>
        ))}
      </View>

      {kneeFlagged.length ? (
        <Text style={[type.bodySmall, { color: colors.tertiary }]}>
          ⚠ Knee caution on {kneeFlagged.join(', ')}
        </Text>
      ) : null}

      {overwrites ? (
        <Text style={[type.bodySmall, { color: colors.tertiary }]}>
          ⚠ You already have a week {plan.week}. Importing replaces its plan — anything you logged
          against it is kept.
        </Text>
      ) : null}
    </View>
  );
}

function IssueList({ issues }: { issues: ValidationIssue[] }) {
  const { colors, shape, spacing, type } = useTheme();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.errorContainer, borderRadius: shape.xl, gap: spacing.sm },
      ]}>
      <Text style={[type.titleSmall, { color: colors.onErrorContainer }]}>
        {issues.length === 1 ? "That plan doesn't match the schema" : `${issues.length} problems with that plan`}
      </Text>

      {issues.slice(0, 8).map((issue, i) => (
        <View key={i} style={{ gap: 2 }}>
          <Text style={[type.labelMedium, styles.path, { color: colors.onErrorContainer }]}>
            {issue.path}
          </Text>
          <Text style={[type.bodySmall, { color: colors.onErrorContainer }]}>{issue.message}</Text>
        </View>
      ))}

      {issues.length > 8 ? (
        <Text style={[type.bodySmall, { color: colors.onErrorContainer }]}>
          …and {issues.length - 8} more.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 64 },

  sourceRow: { flexDirection: 'row', gap: 8 },
  source: { flex: 1, padding: 16, gap: 2, borderWidth: 1 },

  input: {
    minHeight: 160,
    padding: 16,
    textAlignVertical: 'top',
    fontFamily: Platform.select({ android: 'monospace', default: 'Menlo' }),
    borderWidth: 2,
  },

  card: { padding: 16 },
  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  path: { fontFamily: Platform.select({ android: 'monospace', default: 'Menlo' }) },

  footer: { flexDirection: 'row', gap: 8 },
  clear: {
    height: 56,
    paddingHorizontal: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
