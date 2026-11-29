import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { Txt } from '@/components/ui/themed-text';
import { useLook } from '@/theme/look';

/**
 * One of a few choices, with an optional line under it. The pick is filled with ink;
 * the rest are ringed.
 * Size and layout come in `style`; the label's type in `weight`, `size`, `num`.
 */
export function Choice({
  label,
  detail,
  selected,
  onPress,
  role = 'radio',
  weight = 600,
  size = 15,
  num = false,
  accessibilityLabel,
  hitSlop,
  style,
}: Pick<PressableProps, 'accessibilityLabel' | 'hitSlop'> & {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'checkbox';
  weight?: number;
  size?: number;
  num?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { tokens, color } = useLook();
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
          backgroundColor: color(selected ? tokens.onBg : tokens.offBg),
          boxShadow: !selected && tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
        },
        style,
      ]}>
      <Txt weight={weight} size={size} num={num} tone={tone}>{label}</Txt>
      {detail ? (
        <Txt size={14} tone={selected ? tone : 'inkMuted'} style={selected && { opacity: 0.75 }}>
          {detail}
        </Txt>
      ) : null}
    </Pressable>
  );
}
