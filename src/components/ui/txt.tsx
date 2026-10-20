import { Text, type TextProps } from 'react-native';

import { useLook } from '@/theme/look';
import type { Paint, Width } from '@/theme/looks';

/**
 * Text in the look's font. `num` sets it in the look's number face (Ledger's is mono).
 * A size or tone left out is inherited, so a run inside another text changes only
 * what it names.
 */
export function Txt({
  weight = 400,
  size,
  tone,
  num = false,
  width,
  style,
  ...rest
}: TextProps & { weight?: number; size?: number; tone?: Paint; num?: boolean; width?: Width }) {
  const { color, font } = useLook();
  return (
    <Text
      {...rest}
      style={[
        font(num ? 'num' : 'text', weight, width),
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
    <Txt size={16} tone="note" style={[{ lineHeight: 23 }, style]}>
      <Txt weight={700}>Coach: </Txt>
      {text}
    </Txt>
  );
}
