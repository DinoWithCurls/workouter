import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

export type DialogAction = {
  label: string;
  onPress: () => void;
  /** `destructive` paints the label with the error role. */
  tone?: 'default' | 'destructive';
};

/**
 * Material 3 basic dialog, replacing the platform Alert.
 *
 * Alert.alert renders whatever the OS feels like — on Android that's a dialog
 * that ignores the app's palette, shape and type entirely, so the one moment
 * the app asks you to confirm something irreversible is the one moment it stops
 * looking like the app.
 */
export function Dialog({
  visible,
  title,
  supportingText,
  actions,
  onDismiss,
  children,
}: {
  visible: boolean;
  title: string;
  supportingText?: string;
  actions: DialogAction[];
  onDismiss: () => void;
  children?: React.ReactNode;
}) {
  const { colors, shape, spacing, type } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}>
      <View style={styles.scrim}>
        {/* The scrim sits *behind* the dialog rather than wrapping it. Wrapping
            put a Pressable between the dialog and the touch, which swallowed
            gestures before any ScrollView inside could claim them. */}
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.scrim}52` }]}
          onPress={onDismiss}
          accessibilityLabel="Dismiss"
        />

        <View
          style={[
            styles.dialog,
            { backgroundColor: colors.surfaceContainerHigh, borderRadius: shape.xl },
          ]}>
          <Text style={[type.headlineSmall, { color: colors.onSurface }]}>{title}</Text>

          {supportingText ? (
            <Text style={[type.bodyMedium, { color: colors.onSurfaceVariant }]}>
              {supportingText}
            </Text>
          ) : null}

          {children ? <View style={{ gap: spacing.sm }}>{children}</View> : null}

          <View style={styles.actions}>
            {actions.map((action) => (
              <Pressable
                key={action.label}
                onPress={action.onPress}
                style={({ pressed }) => [
                  styles.action,
                  {
                    borderRadius: shape.full,
                    backgroundColor: pressed ? colors.surfaceContainerHighest : 'transparent',
                  },
                ]}>
                <Text
                  style={[
                    type.labelLarge,
                    { color: action.tone === 'destructive' ? colors.error : colors.primary },
                  ]}>
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** A full-width choice inside a dialog, for when the actions aren't a yes/no. */
export function DialogOption({
  label,
  description,
  onPress,
}: {
  label: string;
  description?: string;
  onPress: () => void;
}) {
  const { colors, shape, type } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        {
          borderRadius: shape.lg,
          backgroundColor: pressed ? colors.surfaceContainerHighest : colors.surfaceContainer,
        },
      ]}>
      <Text style={[type.titleSmall, { color: colors.onSurface }]}>{label}</Text>
      {description ? (
        <Text style={[type.bodySmall, { color: colors.onSurfaceVariant }]}>{description}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  // Cap the height so a long dialog can never run off the screen and strand its
  // action buttons somewhere unreachable.
  dialog: { width: '100%', maxWidth: 400, maxHeight: '85%', padding: 24, gap: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 },
  action: { paddingHorizontal: 12, height: 40, justifyContent: 'center', minWidth: 64, alignItems: 'center' },
  option: { padding: 16, gap: 2 },
});
