import { Pressable, Text, View } from 'react-native';

import { COLOURWAYS, COLOURWAY_LABELS } from '@/theme/palettes';
import { useColourway } from '@/theme/colourway';

/**
 * The two-state colourway control. Not a settings screen: it is the app's only
 * preference. Every colour is a semantic Tailwind name, so it must never gain a
 * literal hex.
 */
export function ColourwayToggle() {
  const { colourway, setColourway } = useColourway();

  return (
    <View className="flex-row self-start rounded-full border-chip border-ink bg-chip p-0.5">
      {COLOURWAYS.map((id) => {
        const selected = id === colourway;
        return (
          <Pressable
            key={id}
            onPress={() => setColourway(id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${COLOURWAY_LABELS[id]} colours`}
            className={`rounded-full px-3 py-1 ${selected ? 'bg-state' : ''}`}>
            <Text className={`text-xs font-bold ${selected ? 'text-ink' : 'text-ink/60'}`}>
              {COLOURWAY_LABELS[id]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
