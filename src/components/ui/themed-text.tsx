import { Text, type TextProps } from 'react-native';

import { useLook } from '@/theme/look';
import type { Paint } from '@/theme/looks';

/**
 * `num` sets text in the number face, which is mono.
 * A size or tone left out is inherited, so a run inside another text changes only
 * what it names.
 */
export function ThemedText({
  weight = 400,
  size,
  tone,
  num = false,
  style,
  ...rest
}: TextProps & { weight?: number; size?: number; tone?: Paint; num?: boolean }) {
  const { color, font } = useLook();
  return (
    <Text
      {...rest}
      style={[
        font(num ? 'num' : 'text', weight),
        size != null && { fontSize: size },
        tone != null && { color: color(tone) },
        style,
      ]}
    />
  );
}

/** A note from the coach, as Logging and Week show it. */
export function CoachNote({ text, style }: { text: string; style?: TextProps['style'] }) {
  return (
    <ThemedText size={16} tone="note" style={[{ lineHeight: 23 }, style]}>
      <ThemedText weight={700}>Coach: </ThemedText>
      {text}
    </ThemedText>
  );
}
