import { Text, View } from 'react-native';

import { Diagram } from '@/components/diagrams';
import type { MovementPattern } from '@/data';
import type { PlanExercise } from '@/schema';
import { useColourway } from '@/theme/colourway';
import { paletteColor } from '@/theme/palettes';

/**
 * Name, muscle, the prescription, and the figure.
 *
 * The figure shows **by default** rather than behind a toggle. In a card that no
 * longer shares the screen with five others there is room, and the image is doing
 * *recognition* — am I at the right machine, set up the right way — which is
 * worth nothing if you have to go looking for it.
 */
export function ExerciseHeader({
  exercise,
  pattern,
}: {
  exercise: PlanExercise;
  pattern: MovementPattern | undefined;
}) {
  const { colourway, scheme } = useColourway();

  return (
    <View className="flex-row items-start gap-3">
      {/* Recognition, not instruction — so it sits beside the name rather than
          in a drawer under it. */}
      <View className="rounded-control border-[2.5px] border-ink bg-chip p-1">
        <Diagram
          patternId={exercise.patternId}
          stroke={paletteColor(colourway, scheme, 'ink')}
          accent={paletteColor(colourway, scheme, 'action')}
          size={64}
        />
      </View>

      <View className="flex-1">
        <Text className="text-xl font-black text-ink" numberOfLines={2}>
          {pattern?.name ?? exercise.patternId}
        </Text>
        <Text className="text-[11px] font-bold tracking-wider text-ink/50">
          {(pattern?.muscle ?? '').toUpperCase()}
        </Text>
        <Text className="mt-1 text-sm font-black text-ink">
          {exercise.targetSets} × {exercise.targetReps}
          <Text className="font-bold text-ink/50">
            {exercise.targetWeightKg == null
              ? '  bodyweight'
              : `  @ ${exercise.targetWeightKg} kg`}
          </Text>
        </Text>
        <Text className="text-[11px] font-bold text-ink/50">REST {exercise.restSeconds}s</Text>
      </View>
    </View>
  );
}
