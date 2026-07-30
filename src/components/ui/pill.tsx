import * as Haptics from 'expo-haptics';
import { Pressable, Text } from 'react-native';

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
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`rounded-full border-[2.5px] border-ink px-3 py-1.5 ${
        selected ? 'bg-state' : 'bg-chip'
      }`}>
      <Text className="text-xs font-bold text-ink">{label}</Text>
    </Pressable>
  );
}
