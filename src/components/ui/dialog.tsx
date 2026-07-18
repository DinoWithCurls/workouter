import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { makeStyles } from '@/theme/use-theme';

export type DialogAction = {
  label: string;
  onPress: () => void;
  /** `destructive` paints the label with the error role. */
  tone?: 'default' | 'destructive';
};

/**
 * Material 3 basic dialog, replacing the platform Alert.
 *
 * Alert.alert renders whatever the OS feels like — on Android that's a dialog that
 * ignores the app's palette, shape and type entirely, so the one moment the app
 * asks you to confirm something irreversible is the one moment it stops looking
 * like the app.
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
  const styles = useStyles();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}>
      <View style={styles.scrim}>
        {/* The scrim sits *behind* the dialog rather than wrapping it. Wrapping put
            a Pressable between the dialog and the touch, which swallowed gestures
            before any ScrollView inside could claim them. */}
        <Pressable
          style={[StyleSheet.absoluteFill, styles.scrimFill]}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />

        <View style={styles.dialog}>
          <Text style={styles.title}>{title}</Text>

          {supportingText ? <Text style={styles.supporting}>{supportingText}</Text> : null}

          {children ? <View style={styles.children}>{children}</View> : null}

          <View style={styles.actions}>
            {actions.map((action) => (
              <Pressable
                key={action.label}
                onPress={action.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}>
                <Text
                  style={
                    action.tone === 'destructive' ? styles.actionDestructive : styles.actionLabel
                  }>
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
  const styles = useStyles();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}>
      <Text style={styles.optionLabel}>{label}</Text>
      {description ? <Text style={styles.optionDescription}>{description}</Text> : null}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, shape, spacing, type }) => ({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scrimFill: { backgroundColor: `${colors.scrim}52` },

  // Cap the height so a long dialog can never run off the screen and strand its
  // action buttons somewhere unreachable.
  dialog: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    padding: 24,
    gap: 16,
    borderRadius: shape.xl,
    backgroundColor: colors.surfaceContainerHigh,
  },
  title: { ...type.headlineSmall, color: colors.onSurface },
  supporting: { ...type.bodyMedium, color: colors.onSurfaceVariant },
  children: { gap: spacing.sm },

  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 },
  action: {
    paddingHorizontal: 12,
    height: 40,
    minWidth: 64,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: shape.full,
    backgroundColor: 'transparent',
  },
  actionPressed: { backgroundColor: colors.surfaceContainerHighest },
  actionLabel: { ...type.labelLarge, color: colors.primary },
  actionDestructive: { ...type.labelLarge, color: colors.error },

  option: { padding: 16, gap: 2, borderRadius: shape.lg, backgroundColor: colors.surfaceContainer },
  optionPressed: { backgroundColor: colors.surfaceContainerHighest },
  optionLabel: { ...type.titleSmall, color: colors.onSurface },
  optionDescription: { ...type.bodySmall, color: colors.onSurfaceVariant },
}));
