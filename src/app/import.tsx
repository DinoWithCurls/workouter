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

import { readTextFile } from '@/lib/export';
import { parsePlan, ValidationIssue } from '@/schema';
import { useStore } from '@/store/store';
import { useTheme } from '@/theme/use-theme';

export default function ImportScreen() {
  const { colors, shape, spacing, type } = useTheme();
  const router = useRouter();
  const { importPlan } = useStore();

  const [text, setText] = useState('');
  const [issues, setIssues] = useState<ValidationIssue[] | null>(null);
  const [busy, setBusy] = useState(false);

  const accept = async (raw: string) => {
    const result = parsePlan(raw);

    if (!result.ok) {
      setIssues(result.issues);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setIssues(null);
    await importPlan(result.value);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setText('');
    router.push('/');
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

      const contents = await readTextFile(result.assets[0].uri);
      setText(contents);
      await accept(contents);
    } catch (e) {
      setIssues([{ path: '(file)', message: `couldn't read that file — ${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  };

  const onPaste = async () => {
    const clip = await Clipboard.getStringAsync();
    if (clip) setText(clip);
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
            <Text style={[type.headlineSmall, { color: colors.onSurface }]}>Import a plan</Text>
            <Text style={[type.bodyMedium, { color: colors.onSurfaceVariant }]}>
              Paste the JSON Claude gave you, or pick the .json file.
            </Text>
          </View>

          <View style={styles.buttonRow}>
            <Pressable
              onPress={onPaste}
              style={[styles.secondaryButton, { backgroundColor: colors.secondaryContainer }]}>
              <Text style={[type.labelLarge, { color: colors.onSecondaryContainer }]}>
                Paste from clipboard
              </Text>
            </Pressable>
            <Pressable
              onPress={onPickFile}
              disabled={busy}
              style={[styles.secondaryButton, { backgroundColor: colors.secondaryContainer }]}>
              <Text style={[type.labelLarge, { color: colors.onSecondaryContainer }]}>
                Pick a file
              </Text>
            </Pressable>
          </View>

          <TextInput
            value={text}
            onChangeText={setText}
            placeholder='{ "week": 1, "phase": "ease", ... }'
            placeholderTextColor={colors.onSurfaceVariant}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.input,
              type.bodySmall,
              {
                color: colors.onSurface,
                backgroundColor: colors.surfaceContainer,
                borderRadius: shape.lg,
                borderColor: issues ? colors.error : 'transparent',
              },
            ]}
          />

          {issues ? (
            <View
              style={[
                styles.issues,
                { backgroundColor: colors.errorContainer, borderRadius: shape.lg },
              ]}>
              <Text style={[type.titleSmall, { color: colors.onErrorContainer }]}>
                That plan doesn&apos;t match the schema
              </Text>
              {issues.map((issue, i) => (
                <View key={i} style={styles.issue}>
                  <Text style={[type.labelMedium, { color: colors.onErrorContainer }]}>
                    {issue.path}
                  </Text>
                  <Text style={[type.bodySmall, { color: colors.onErrorContainer }]}>
                    {issue.message}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <Pressable
            onPress={() => accept(text)}
            disabled={!text.trim()}
            style={[
              styles.primaryButton,
              { backgroundColor: colors.primary, opacity: text.trim() ? 1 : 0.4 },
            ]}>
            <Text style={[type.labelLarge, { color: colors.onPrimary }]}>Import plan</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 64 },

  buttonRow: { flexDirection: 'row', gap: 8 },
  secondaryButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },

  input: {
    minHeight: 220,
    padding: 16,
    textAlignVertical: 'top',
    fontFamily: Platform.select({ android: 'monospace', default: 'Menlo' }),
    borderWidth: 2,
  },

  issues: { padding: 16, gap: 12 },
  issue: { gap: 2 },
});
