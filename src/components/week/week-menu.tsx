import { Pressable, Text, View } from 'react-native';

import { Sheet } from '@/components/ui/sheet';
import { useLook } from '@/theme/look';
import { sepLineStyle } from '@/theme/looks';

export type MenuItem = { label: string; onPress: () => void };

/** The ⋯ menu on Week: what can be done to the week or the day on show. */
export function WeekMenu({ visible, title, items, onClose }: { visible: boolean; title: string; items: MenuItem[]; onClose: () => void }) {
  const { tokens, color, font } = useLook();
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <View>
        {items.map((item) => (
          <Pressable
            key={item.label}
            onPress={item.onPress}
            accessibilityRole="button"
            style={{ minHeight: 56, ...sepLineStyle(tokens, color('rule')) }}
            className="justify-center">
            <Text style={{ ...font('text', 600), fontSize: 17, color: color('ink') }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}
