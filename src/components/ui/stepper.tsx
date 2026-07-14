import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { makeStyles } from '@/theme/use-theme';

/**
 * A number field you drive with your thumb.
 *
 * Steppers rather than a keyboard: the soft keyboard covers half the screen and
 * would hide the very rows you're editing. The number itself is still tappable for
 * the odd value a stepper would take too long to reach.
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
  const styles = useStyles();

  // `text` only exists while you're typing an odd value by hand. The rest of the
  // time the displayed number is derived straight from `value`, so there's nothing
  // to keep in sync.
  const [text, setText] = useState<string | null>(null);
  const editing = text !== null;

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
      <View style={[styles.row, disabled && styles.disabled]}>
        <Pressable
          onPress={() => bump(-step)}
          disabled={disabled}
          hitSlop={6}
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          accessibilityRole="button"
          accessibilityLabel={`decrease ${label ?? 'value'}`}>
          <Text style={styles.buttonGlyph}>−</Text>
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
            style={[styles.value, styles.input]}
          />
        ) : (
          <Pressable
            onPress={() => !disabled && setText(String(value))}
            disabled={disabled}
            style={styles.valueWrap}>
            <Text
              style={styles.value}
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
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          accessibilityRole="button"
          accessibilityLabel={`increase ${label ?? 'value'}`}>
          <Text style={styles.buttonGlyph}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, shape, type }) => ({
  // The stepper flexes to whatever width the row can spare. A fixed width pushed
  // the check button — the one control that matters — off the right edge.
  wrap: { flex: 1, gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: shape.full,
  },
  disabled: { opacity: 0.4 },

  // 48dp is the MD3 minimum touch target, so the −/+ keys hold that height
  // absolutely. Width may shrink on a narrow phone (RN defaults flexShrink to 0,
  // which is what let the row overflow), and the numeral scales down rather than
  // pushing anything off screen.
  button: {
    width: 44,
    minWidth: 40,
    flexShrink: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: shape.full,
    backgroundColor: 'transparent',
  },
  buttonPressed: { backgroundColor: colors.surfaceContainerHighest },
  buttonGlyph: { fontSize: 24, fontWeight: '500', color: colors.onSurfaceVariant },

  // The value centres inside the pill. It must not take flex:1 — that stretches
  // the Text to the full 48dp and renders the digits along its top edge.
  valueWrap: { flex: 1, minWidth: 24, alignItems: 'center', justifyContent: 'center' },
  value: {
    ...type.numeral,
    width: '100%',
    textAlign: 'center',
    includeFontPadding: false,
    color: colors.onSurface,
  },
  // TextInput carries its own vertical padding on Android, which would shift the
  // digits the moment you tap to type an odd value.
  input: { paddingVertical: 0, height: 48, textAlignVertical: 'center' },
}));
