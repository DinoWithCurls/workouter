import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { useLook } from '@/theme/look';
import { dividerStyle } from '@/theme/looks';

export type MenuItem = { label: string; onPress: () => void };

/** The ⋯ menu on Week: what can be done to the week or the day on show. */
export function WeekMenu({ visible, title, items, onClose }: { visible: boolean; title: string; items: MenuItem[]; onClose: () => void }) {
  const { tokens, color } = useLook();
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <View>
        {items.map((item) => (
          <Button
            key={item.label}
            label={item.label}
            size={17}
            onPress={item.onPress}
            style={{ minHeight: 56, ...dividerStyle(tokens, color('rule')) }}
          />
        ))}
      </View>
    </Sheet>
  );
}
