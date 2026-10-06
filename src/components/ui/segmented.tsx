import { Pressable, Text, View } from 'react-native';

import { useLook } from '@/theme/look';

/**
 * Three choices side by side: How it felt, Outcome, light/dark. Each look draws the
 * track and the unselected segments its own way; the selected one is `onBg`/`onFg`.
 *
 * With `clearable`, tapping the selected segment clears it (an answer can be taken
 * back); without it there is always a selection.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  clearable = false,
  fontSize = 15,
  accessibilityLabel,
}: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (next: T | null) => void;
  clearable?: boolean;
  fontSize?: number;
  accessibilityLabel: string;
}) {
  const { tokens, color, font } = useLook();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{
        padding: tokens.segPad,
        borderRadius: tokens.rBtn,
        backgroundColor: color(tokens.segWrap),
        gap: 4,
      }}
      className="flex-row">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(selected ? (clearable ? null : o.value) : o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={{
              height: 48,
              borderRadius: tokens.rBtn,
              backgroundColor: color(selected ? tokens.onBg : tokens.offBg),
              boxShadow:
                !selected && tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
            }}
            className="flex-1 items-center justify-center">
            <Text
              numberOfLines={1}
              style={{
                ...font('text', 600),
                fontSize,
                color: color(selected ? tokens.onFg : 'ink'),
              }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
