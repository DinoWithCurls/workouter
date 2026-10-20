import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { Txt } from '@/components/ui/txt';
import { useLook } from '@/theme/look';
import type { Width } from '@/theme/looks';

/**
 * One of a few choices, with an optional line under it. The pick is filled with ink
 * (the action colour in Day colour); the rest take the look's off fill, ringed in Ledger.
 * - `onSheet`: on a sheet, where Floor's off fill is the sheet's own colour, so the rest
 *   take the page's instead.
 * - `ringed`: the rest are a ring on nothing, in every look (Equipment's rows).
 * Size and layout come in `style`; the label's type in `weight`, `size`, `num`, `width`.
 */
export function Choice({
  label,
  detail,
  selected,
  onPress,
  role = 'radio',
  onSheet = false,
  ringed = false,
  weight = 600,
  size = 15,
  num = false,
  width,
  accessibilityLabel,
  hitSlop,
  style,
}: Pick<PressableProps, 'accessibilityLabel' | 'hitSlop'> & {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'checkbox';
  onSheet?: boolean;
  ringed?: boolean;
  weight?: number;
  size?: number;
  num?: boolean;
  width?: Width;
  style?: StyleProp<ViewStyle>;
}) {
  const { tokens, color } = useLook();
  const off = ringed ? 'transparent' : onSheet && tokens.offBg === tokens.sheetBg ? 'ground' : tokens.offBg;
  const tone = selected ? tokens.onFg : 'ink';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      hitSlop={hitSlop}
      accessibilityState={{ checked: selected }}
      style={[
        {
          justifyContent: 'center',
          borderRadius: tokens.rBtn,
          backgroundColor: color(selected ? tokens.onBg : off),
          boxShadow: !selected && (ringed || tokens.chipBd) ? `inset 0 0 0 1px ${color('rule')}` : undefined,
        },
        style,
      ]}>
      <Txt weight={weight} size={size} num={num} width={width} tone={tone}>{label}</Txt>
      {detail ? (
        <Txt size={14} tone={selected ? tone : 'inkMuted'} style={selected && { opacity: 0.75 }}>
          {detail}
        </Txt>
      ) : null}
    </Pressable>
  );
}
