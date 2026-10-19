import { Pressable } from 'react-native';

import { Txt } from '@/components/ui/txt';
import { useLook } from '@/theme/look';

/** One of a few choices, as a row with an optional line under it: the picked one filled, the rest ringed. */
export function Choice({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { tokens, color } = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={{
        minHeight: 60,
        paddingVertical: 10,
        paddingHorizontal: 14,
        gap: 2,
        borderRadius: tokens.r,
        backgroundColor: selected ? color('surfaceStrong') : 'transparent',
        boxShadow: selected ? undefined : `inset 0 0 0 1px ${color('rule')}`,
      }}
      className="justify-center">
      <Txt weight={700} size={16} tone="ink">{label}</Txt>
      {detail ? <Txt size={14} tone="inkMuted">{detail}</Txt> : null}
    </Pressable>
  );
}
