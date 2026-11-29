import { vars } from 'nativewind';
import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/ui/themed-text';
import { useLook } from '@/theme/look';
import { paletteVars } from '@/theme/palettes';

type DialogAction = {
  label: string;
  onPress: () => void;
  /** `action` is the filled button: the one action the dialog is for. */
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
  const { scheme, tint, tokens, color } = useLook();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}>
      <View style={vars(paletteVars(scheme, tint))} className="flex-1">
        <View className="flex-1 items-center justify-center p-6">
          {/* The scrim sits behind the dialog rather than wrapping it: a wrapping
              Pressable would swallow gestures before an inner ScrollView could claim
              them. */}
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: color(tokens.scrim) }]}
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
          />

          {/* Height is capped so a long dialog cannot strand its buttons off-screen.
              `maxWidth: 400` limits line length on tablets (with `w-full` it is
              min(screen, 400)); it is not a guess about the device. */}
          <View
            style={{
              maxWidth: 400,
              maxHeight: '85%',
              gap: 16,
              padding: 20,
              backgroundColor: color(tokens.sheetBg),
              borderRadius: tokens.sheetRadius,
              boxShadow: tokens.sheetTop ? `inset 0 0 0 1.5px ${color(tokens.sheetTop.paint)}` : undefined,
            }}
            className="w-full">
            <View style={{ gap: 6 }}>
              <ThemedText accessibilityRole="header" weight={tokens.titleWeight} size={20} tone="ink" style={{ lineHeight: 25 }}>
                {title}
              </ThemedText>
              {supportingText ? (
                <ThemedText size={15} tone="inkMuted" style={{ lineHeight: 22.5 }}>{supportingText}</ThemedText>
              ) : null}
            </View>

            {children ? <View style={{ gap: 8 }}>{children}</View> : null}

            <View style={{ gap: 8 }} className="flex-row">
              {actions.map((action) =>
                action.tone === 'action' ? (
                  <Button key={action.label} variant="primary" label={action.label} weight={700} height={48} onPress={action.onPress} className="flex-1" />
                ) : (
                  <Button
                    key={action.label}
                    variant="outline"
                    label={action.label}
                    height={48}
                    onPress={action.onPress}
                    style={{ paddingHorizontal: 16 }}
                    className={actions.length === 1 ? 'flex-1' : undefined}
                  />
                ),
              )}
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
    <Button variant="strong" onPress={onPress} style={{ alignItems: 'flex-start', paddingVertical: 12, paddingHorizontal: 16, gap: 2 }}>
      <ThemedText weight={700} size={16} tone="ink">{label}</ThemedText>
      {description ? <ThemedText size={13} tone="inkMuted" style={{ lineHeight: 18 }}>{description}</ThemedText> : null}
    </Button>
  );
}
