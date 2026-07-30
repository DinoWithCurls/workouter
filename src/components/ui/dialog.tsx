import { vars } from 'nativewind';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useColourway } from '@/theme/colourway';
import { paletteVars } from '@/theme/palettes';

export type DialogAction = {
  label: string;
  onPress: () => void;
  /** `destructive` paints the label in the action colour, alone among the row. */
  tone?: 'default' | 'destructive';
};

/**
 * The app's own dialog, replacing the platform Alert.
 *
 * `Alert.alert` renders whatever the OS feels like — on Android a dialog that
 * ignores the app's palette, shape and type entirely, so the one moment the app
 * asks you to confirm something irreversible is the one moment it stops looking
 * like the app.
 *
 * **The palette is re-applied inside the `Modal` on purpose.** A Modal is a
 * separate native root, and the CSS variables `ColourwayProvider` paints onto the
 * tree do not cross that boundary — without this the dialog renders with every
 * semantic colour unresolved, which is transparent-on-transparent rather than a
 * loud failure. Anything else that ever renders in a Modal needs the same.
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
  const { colourway, scheme } = useColourway();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}>
      <View style={vars(paletteVars(colourway, scheme))} className="flex-1">
        <View className="flex-1 items-center justify-center p-6">
          {/* The scrim sits *behind* the dialog rather than wrapping it. Wrapping
              put a Pressable between the dialog and the touch, which swallowed
              gestures before any ScrollView inside could claim them. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            className="bg-ink/40"
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
          />

          {/* Height is capped so a long dialog can never run off the screen and
              strand its action buttons somewhere unreachable.

              `maxWidth: 400` stays a fixed number on purpose — it is a limit on line
              length, not a guess about the device. Paired with `w-full` it means
              min(screen, 400), so it already adapts downwards; what it prevents is a
              dialog stretching to the full width of a tablet, where the text would
              be unreadable for having too long a measure. */}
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
                  className="min-h-11 min-w-16 items-center justify-center rounded-control border-[3px] border-ink bg-chip px-4 py-2.5">
                  <Text
                    className={`text-xs font-black tracking-wide ${
                      action.tone === 'destructive' ? 'text-action' : 'text-ink'
                    }`}>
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
      className="gap-0.5 rounded-control border-[2.5px] border-ink bg-chip p-4 active:bg-state">
      <Text className="font-black text-ink">{label}</Text>
      {description ? (
        <Text className="text-xs font-medium text-ink/60">{description}</Text>
      ) : null}
    </Pressable>
  );
}
