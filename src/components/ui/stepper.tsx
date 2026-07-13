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
  suffix,
  label,
  disabled,
}: {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  suffix?: string;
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
      {label ? (
        <Text style={[type.labelSmall, styles.label, { color: colors.onSurfaceVariant }]}>
          {label.toUpperCase()}
        </Text>
      ) : null}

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
            style={[type.numeral, styles.value, { color: colors.onSurface }]}
          />
        ) : (
          <Pressable
            onPress={() => !disabled && beginEditing()}
            disabled={disabled}
            style={styles.valueWrap}>
            <Text style={[type.numeral, styles.value, { color: colors.onSurface }]}>
              {value}
              {suffix ? <Text style={[type.labelMedium, { color: colors.onSurfaceVariant }]}>{` ${suffix}`}</Text> : null}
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
  wrap: { gap: 4 },
  label: { marginLeft: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  // 48dp is the MD3 minimum touch target; these run a little larger because
  // they get hit mid-set.
  button: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  buttonGlyph: { fontSize: 26, fontWeight: '500', lineHeight: 30 },
  valueWrap: { minWidth: 74, alignItems: 'center' },
  value: { minWidth: 74, textAlign: 'center' },
});
