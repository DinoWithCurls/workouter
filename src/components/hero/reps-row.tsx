import { Pressable, Text, View } from 'react-native';

import { KEY_GLYPH_SCALE } from '@/components/ui/type-scale';

/**
 * Reps stay a +/- stepper rather than joining the ladder: few values are in play and
 * there is no rack to model, so a second sliding control would be two things to aim
 * at.
 */
export function RepsRow({ reps, onChange }: { reps: number; onChange: (next: number) => void }) {
  const bump = (dir: 1 | -1) => {
    const next = Math.max(0, reps + dir);
    if (next === reps) return;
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
      className="h-12 w-12 items-center justify-center rounded-control border-[3px] border-ink bg-surface-strong active:bg-action">
      {/* As with the ladder's keys, the 48dp target is fixed and the glyph scale is
          capped instead (`ui/type-scale.ts`). */}
      <Text
        className="text-2xl font-black leading-none text-ink"
        maxFontSizeMultiplier={KEY_GLYPH_SCALE}>
        {glyph}
      </Text>
    </Pressable>
  );
}
