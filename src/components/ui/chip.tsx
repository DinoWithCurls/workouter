import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { useTheme } from '@/theme/use-theme';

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
  style?: ViewStyle;
}) {
  const { colors, shape, type } = useTheme();

  const tones: Record<Tone, { bg: string; fg: string; border: string }> = {
    neutral: {
      bg: selected ? colors.secondaryContainer : 'transparent',
      fg: selected ? colors.onSecondaryContainer : colors.onSurfaceVariant,
      border: colors.outlineVariant,
    },
    primary: {
      bg: colors.primaryContainer,
      fg: colors.onPrimaryContainer,
      border: colors.primaryContainer,
    },
    caution: {
      bg: colors.tertiaryContainer,
      fg: colors.onTertiaryContainer,
      border: colors.tertiaryContainer,
    },
    error: {
      bg: colors.errorContainer,
      fg: colors.onErrorContainer,
      border: colors.errorContainer,
    },
  };

  const t = tones[tone];
  const Wrapper: any = onPress ? Pressable : View;

  return (
    <Wrapper
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: t.bg, borderColor: t.border, borderRadius: shape.sm },
        style,
      ]}>
      <Text style={[type.labelLarge, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 12,
    height: 32,
    justifyContent: 'center',
    borderWidth: 1,
  },
});
