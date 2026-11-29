import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/ui/themed-text';
import type { Paint } from '@/theme/looks';

/**
 * The 56 dp bar over a page that isn't a tab: a back link ("← You") and, on the
 * right, whatever the page needs there.
 */
export function PageHeader({
  back,
  onBack,
  backPaint = 'ink',
  label,
  right,
}: {
  /** Where back goes, as the lifter knows it: "You", "Day 2 · Pull". */
  back: string;
  /** What a screen reader says, when "Back to {back}" doesn't fit: a page whose link is just "Back". */
  label?: string;
  onBack: () => void;
  backPaint?: Paint;
  right?: React.ReactNode;
}) {
  return (
    <View style={{ height: 56, paddingHorizontal: 4 }} className="flex-row items-center justify-between">
      <Button
        onPress={onBack}
        accessibilityLabel={label ?? `Back to ${back}`}
        height={48}
        style={{ paddingHorizontal: 12 }}
        className="flex-shrink">
        <ThemedText weight={600} size={16} tone={backPaint} numberOfLines={1}>← {back}</ThemedText>
      </Button>
      {right}
    </View>
  );
}
