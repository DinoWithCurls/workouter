import { Pressable, Text, View } from 'react-native';

import type { Paint } from '@/theme/looks';
import { useLook } from '@/theme/look';

/**
 * The 56 dp bar over a page that isn't a tab: a back link ("← You") and, on the
 * right, whatever the page needs there.
 */
export function PageHeader({
  back,
  onBack,
  backPaint = 'ink',
  right,
}: {
  /** Where back goes, as the lifter knows it: "You", "Day 2 · Pull". */
  back: string;
  onBack: () => void;
  backPaint?: Paint;
  right?: React.ReactNode;
}) {
  const { color, font } = useLook();
  return (
    <View
      style={{ height: 56, paddingHorizontal: 4 }}
      className="flex-row items-center justify-between">
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={`Back to ${back}`}
        style={{ height: 48, paddingHorizontal: 12 }}
        className="justify-center">
        <Text
          numberOfLines={1}
          style={{ ...font('text', 600), fontSize: 16, color: color(backPaint) }}>
          ← {back}
        </Text>
      </Pressable>
      {right}
    </View>
  );
}
