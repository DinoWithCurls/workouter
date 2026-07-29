import { Pressable, Text } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { hitSlopTo } from '@/components/ui/hit-slop';

/** A logged set, compact. Tap to correct it, ✕ to forget it. */
export function Receipt({
  index,
  weightKg,
  reps,
  loaded,
  editing,
  reduceMotion,
  onPress,
  onRemove,
}: {
  index: number;
  weightKg: number;
  reps: number;
  loaded: boolean;
  editing: boolean;
  reduceMotion: boolean;
  onPress: () => void;
  onRemove: () => void;
}) {
  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(220)}
      className={`flex-row items-center rounded-control border-[2.5px] border-ink ${
        editing ? 'bg-state' : 'bg-chip'
      }`}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`set ${index + 1}, ${loaded ? `${weightKg} kilograms, ` : ''}${reps} reps — edit`}
        className="py-1.5 pl-2.5 pr-1.5">
        <Text className="text-sm font-black text-ink">
          {loaded ? `${weightKg} × ${reps}` : `${reps} reps`}
        </Text>
      </Pressable>

      <Pressable
        onPress={onRemove}
        // ~24dp painted, counting its own padding — a ✕ that has to stay small
        // enough not to dominate the chip it sits in.
        hitSlop={hitSlopTo(24)}
        accessibilityRole="button"
        accessibilityLabel={`remove set ${index + 1}`}
        className="py-1.5 pl-1 pr-2.5">
        <Text className="text-xs font-bold text-ink/50">✕</Text>
      </Pressable>
    </Animated.View>
  );
}
