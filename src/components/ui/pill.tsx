import { Pressable, Text } from 'react-native';

import { hitSlopTo } from '@/components/ui/hit-slop';

/**
 * `py-1.5` around one line of `text-xs` paints ~28dp, well under the 48dp other
 * controls are held to. Pills stay small because they sit three or four to a row, so
 * the target grows via `hitSlop` and the paint does not. This matters because the
 * chip carries the difficulty rating, which the export gate requires and which
 * drives progression.
 */
const PILL_SLOP = hitSlopTo(28);

/**
 * A selectable chip. In `ui/` because it does not know what it selects: implement,
 * ROM variant and difficulty all use it.
 */
export function Pill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={PILL_SLOP}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`rounded-full border-[2.5px] border-ink px-3 py-1.5 ${
        selected ? 'bg-action' : 'bg-surface-strong'
      }`}>
      <Text className="text-xs font-bold text-ink">{label}</Text>
    </Pressable>
  );
}
