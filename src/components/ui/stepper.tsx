import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/**
 * A number field you drive with your thumb.
 *
 * Steppers rather than a keyboard: the soft keyboard covers half the screen and
 * would hide the very rows you're editing. The number itself is still tappable
 * for the odd value a stepper would take too long to reach.
 */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  label,
  disabled,
}: {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  /** Accessibility label only — units are shown once as a column header. */
  label?: string;
  disabled?: boolean;
}) {
  const { colors, shape, type } = useTheme();

  // `text` only exists while you're typing an odd value by hand. The rest of the
  // time the displayed number is derived straight from `value`, so there's
  // nothing to keep in sync.
  const [text, setText] = useState<string | null>(null);
  const editing = text !== null;

  const beginEditing = () => setText(String(value));

  const bump = (delta: number) => {
    if (disabled) return;
    const next = Math.max(min, Math.round((value + delta) * 100) / 100);
    if (next === value) return;
    Haptics.selectionAsync();
    onChange(next);
  };

  const commit = () => {
    const parsed = Number((text ?? '').replace(',', '.'));
    setText(null);
    if (Number.isFinite(parsed) && parsed >= min) onChange(parsed);
  };

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.row,
          {
            backgroundColor: colors.surfaceContainerHigh,
            borderRadius: shape.full,
            opacity: disabled ? 0.4 : 1,
          },
        ]}>
        <Pressable
          onPress={() => bump(-step)}
          disabled={disabled}
          hitSlop={6}
          style={({ pressed }) => [
            styles.button,
            { borderRadius: shape.full, backgroundColor: pressed ? colors.surfaceContainerHighest : 'transparent' },
          ]}
          accessibilityLabel={`decrease ${label ?? 'value'}`}>
          <Text style={[styles.buttonGlyph, { color: colors.onSurfaceVariant }]}>−</Text>
        </Pressable>

        {editing ? (
          <TextInput
            value={text ?? ''}
            onChangeText={setText}
            onBlur={commit}
            onSubmitEditing={commit}
            keyboardType="decimal-pad"
            autoFocus
            selectTextOnFocus
            style={[type.numeral, styles.value, styles.input, { color: colors.onSurface }]}
          />
        ) : (
          <Pressable
            onPress={() => !disabled && beginEditing()}
            disabled={disabled}
            style={styles.valueWrap}>
            <Text
              style={[type.numeral, styles.value, { color: colors.onSurface }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}>
              {value}
            </Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => bump(step)}
          disabled={disabled}
          hitSlop={6}
          style={({ pressed }) => [
            styles.button,
            { borderRadius: shape.full, backgroundColor: pressed ? colors.surfaceContainerHighest : 'transparent' },
          ]}
          accessibilityLabel={`increase ${label ?? 'value'}`}>
          <Text style={[styles.buttonGlyph, { color: colors.onSurfaceVariant }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The stepper flexes to whatever width the row can spare. It used to be a
  // fixed 178dp, which pushed the check button — the one control that matters —
  // off the right edge of the screen.
  wrap: { flex: 1, gap: 4 },
  label: { marginLeft: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  // 48dp is the MD3 minimum touch target, so the −/+ keys hold that height
  // absolutely. Width is allowed to shrink on a narrow phone (RN defaults
  // flexShrink to 0, which is what let the row overflow in the first place),
  // and the numeral scales down rather than pushing anything off screen.
  button: {
    width: 44,
    minWidth: 40,
    flexShrink: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonGlyph: { fontSize: 24, fontWeight: '500' },
  // The value centres inside the pill. It must not take flex:1 — that stretches
  // the Text to the full 48dp and renders the digits along its top edge, which
  // is what left the number sitting high above the −/+ keys.
  valueWrap: { flex: 1, minWidth: 24, alignItems: 'center', justifyContent: 'center' },
  value: { width: '100%', textAlign: 'center', includeFontPadding: false },
  // TextInput carries its own vertical padding on Android, which would shift the
  // digits the moment you tap to type an odd value.
  input: { paddingVertical: 0, height: 48, textAlignVertical: 'center' },
});
