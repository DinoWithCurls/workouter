import { Pressable, View } from 'react-native';

import { ThemedText } from '@/components/ui/themed-text';
import { useLook } from '@/theme/look';

/**
 * Three choices side by side: How it felt, Outcome, light/dark. The selected
 * one is `selectedBg`/`selectedFg`; the rest are ringed.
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
  const { tokens, color } = useLook();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{
        padding: tokens.segmentPadding,
        borderRadius: tokens.buttonRadius,
        backgroundColor: color(tokens.segmentTrack),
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
              borderRadius: tokens.buttonRadius,
              backgroundColor: color(selected ? tokens.selectedBg : tokens.unselectedBg),
              boxShadow:
                !selected && tokens.chipOutline ? `inset 0 0 0 1px ${color('rule')}` : undefined,
            }}
            className="flex-1 items-center justify-center">
            <ThemedText numberOfLines={1} weight={600} size={fontSize} tone={selected ? tokens.selectedFg : 'ink'}>
              {o.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}
