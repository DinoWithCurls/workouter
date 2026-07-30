import * as Haptics from 'expo-haptics';
import { Pressable, Text, View } from 'react-native';

/**
 * Reps stay a ± stepper rather than joining the ladder. There are only a handful
 * of values in play and no rack to model — a second sliding control would be two
 * things to aim at where one is the decision.
 */
export function RepsRow({ reps, onChange }: { reps: number; onChange: (next: number) => void }) {
  const bump = (dir: 1 | -1) => {
    const next = Math.max(0, reps + dir);
    if (next === reps) return;
    Haptics.selectionAsync();
    onChange(next);
  };

  return (
    <View className="flex-row items-center justify-center gap-4">
      <RepKey glyph="−" label="decrease reps" onPress={() => bump(-1)} />
      <View className="items-center">
        <Text className="text-3xl font-black leading-none text-ink">{reps}</Text>
        <Text className="text-[10px] font-bold tracking-wider text-ink/50">REPS</Text>
      </View>
      <RepKey glyph="+" label="increase reps" onPress={() => bump(1)} />
    </View>
  );
}

function RepKey({ glyph, label, onPress }: { glyph: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      // No hitSlop: h-12 is already the 48dp minimum, and slop past it only
      // steals taps from the key on the other side of the number.
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-12 w-12 items-center justify-center rounded-control border-[3px] border-ink bg-chip active:bg-state">
      <Text className="text-2xl font-black leading-none text-ink">{glyph}</Text>
    </Pressable>
  );
}
