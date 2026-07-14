import React from 'react';
import { Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';

import { makeStyles } from '@/theme/use-theme';

type Tone = 'neutral' | 'primary' | 'caution' | 'error';

export function Chip({
  label,
  tone = 'neutral',
  selected,
  onPress,
  style,
}: {
  label: string;
  tone?: Tone;
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();

  // Only `neutral` has an unselected state — the other tones are already a
  // statement, so selecting one changes nothing about how it looks.
  const unselected = tone === 'neutral' && !selected;

  const surface = unselected
    ? styles.neutral
    : tone === 'neutral'
      ? styles.neutralSelected
      : styles[tone];

  const text = unselected
    ? styles.neutralLabel
    : tone === 'neutral'
      ? styles.neutralSelectedLabel
      : styles[`${tone}Label` as const];

  const content = (
    <Text style={text} numberOfLines={1}>
      {label}
    </Text>
  );

  if (!onPress) return <View style={[styles.chip, surface, style]}>{content}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[styles.chip, surface, style]}>
      {content}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, shape, type }) => ({
  chip: {
    paddingHorizontal: 12,
    height: 32,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: shape.sm,
  },

  neutral: { backgroundColor: 'transparent', borderColor: colors.outlineVariant },
  neutralLabel: { ...type.labelLarge, color: colors.onSurfaceVariant },

  neutralSelected: {
    backgroundColor: colors.secondaryContainer,
    borderColor: colors.outlineVariant,
  },
  neutralSelectedLabel: { ...type.labelLarge, color: colors.onSecondaryContainer },

  primary: { backgroundColor: colors.primaryContainer, borderColor: colors.primaryContainer },
  primaryLabel: { ...type.labelLarge, color: colors.onPrimaryContainer },

  caution: { backgroundColor: colors.tertiaryContainer, borderColor: colors.tertiaryContainer },
  cautionLabel: { ...type.labelLarge, color: colors.onTertiaryContainer },

  error: { backgroundColor: colors.errorContainer, borderColor: colors.errorContainer },
  errorLabel: { ...type.labelLarge, color: colors.onErrorContainer },
}));
