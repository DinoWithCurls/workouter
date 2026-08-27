import { Pressable, Text } from 'react-native';

import { hitSlopTo } from '@/components/ui/hit-slop';

/**
 * `py-1.5` around one line of `text-xs` — about 28dp painted, which is well under
 * the 48dp every other control in the app is held to.
 *
 * It stays visually small on purpose: these sit three and four to a row and a chip
 * padded to 48dp would dominate the card. So the target grows and the paint does
 * not, which is exactly what `hitSlop` is for.
 *
 * This one matters more than its size suggests. The chip renders the difficulty
 * rating, and the export gate refuses to let a week out without it because that
 * rating drives next week's progression more than the numbers do. It was the
 * smallest target in the app on the highest-value tap.
 */
const PILL_SLOP = hitSlopTo(28);

/**
 * A selectable chip. Lives in `ui/` rather than with the Hero card because it
 * carries no knowledge of what it is selecting — implement, ROM variant and
 * difficulty are three different decisions wearing the same control.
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
        selected ? 'bg-state' : 'bg-chip'
      }`}>
      <Text className="text-xs font-bold text-ink">{label}</Text>
    </Pressable>
  );
}
