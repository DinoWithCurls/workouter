import { vars } from 'nativewind';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useLook } from '@/theme/look';
import { paletteVars } from '@/theme/palettes';

export type DialogAction = {
  label: string;
  onPress: () => void;
  /** `action` paints the label in the look's accent for text (`sigText`): the one action the dialog is for. */
  tone?: 'default' | 'action';
};

/**
 * The app's own dialog, replacing the platform Alert, which on Android ignores the
 * app's palette, shape and type, so confirming something irreversible would look
 * like a different app.
 *
 * The palette is re-applied inside the `Modal` on purpose: a Modal is a separate
 * native root, so the CSS variables `LookProvider` sets do not cross it and
 * every semantic colour would be unresolved. Anything else rendered in a Modal needs
 * the same.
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
  const { look, scheme, tint, tokens, color } = useLook();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}>
      <View style={vars(paletteVars(look, scheme, tint))} className="flex-1">
        <View className="flex-1 items-center justify-center p-6">
          {/* The scrim sits behind the dialog rather than wrapping it: a wrapping
              Pressable would swallow gestures before an inner ScrollView could claim
              them. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            className="bg-ink/40"
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
          />

          {/* Height is capped so a long dialog cannot strand its buttons off-screen.
              `maxWidth: 400` limits line length on tablets (with `w-full` it is
              min(screen, 400)); it is not a guess about the device. */}
          <View
            style={{ maxWidth: 400, maxHeight: '85%' }}
            className="w-full gap-4 rounded-card border-[3px] border-ink bg-surface p-6">
            <Text className="text-2xl font-black text-ink">{title}</Text>

            {supportingText ? (
              <Text className="text-sm font-medium text-ink/70">{supportingText}</Text>
            ) : null}

            {children ? <View className="gap-2">{children}</View> : null}

            <View className="flex-row flex-wrap justify-end gap-2">
              {actions.map((action) => (
                <Pressable
                  key={action.label}
                  onPress={action.onPress}
                  accessibilityRole="button"
                  className="min-h-11 min-w-16 items-center justify-center rounded-control border-[3px] border-ink bg-surface-strong px-4 py-2.5">
                  <Text
                    className="text-xs font-black tracking-wide text-ink"
                    style={action.tone === 'action' ? { color: color(tokens.sigText) } : undefined}>
                    {action.label.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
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
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="gap-0.5 rounded-control border-[2.5px] border-ink bg-surface-strong p-4 active:bg-action">
      <Text className="font-black text-ink">{label}</Text>
      {description ? (
        <Text className="text-xs font-medium text-ink/60">{description}</Text>
      ) : null}
    </Pressable>
  );
}
