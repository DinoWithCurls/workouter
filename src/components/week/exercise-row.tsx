import { Pressable, View } from 'react-native';

import { Diagram } from '@/components/diagrams';
import { ThemedText } from '@/components/ui/themed-text';
import type { Row } from '@/store/week';
import { useLook } from '@/theme/look';
import { dividerStyle } from '@/theme/looks';

/**
 * One exercise on Week: its diagram, the name, the sets so far (or the target), and
 * on the right the planned load over a bead per set. A done row goes quiet; the row
 * being trained is set heavier. Off-plan work is in the changed colour; a planned
 * exercise swapped out is struck through.
 */
export function ExerciseRow({ patternId, row, onPress }: { patternId: string; row: Row; onPress: () => void }) {
  const { tokens, color } = useLook();
  const quiet = row.done ? 'inkMuted' : 'ink';
  const offPlan = row.kind === 'offPlan';
  const swapped = row.kind === 'swapped';
  const sets = `${row.setsDone} ${row.setsDone === 1 ? 'set' : 'sets'}`;
  const label = swapped
    ? `${row.name}, ${row.sub}`
    : offPlan
      ? `${row.name}, off-plan, ${sets}${row.done ? ', done' : ''}`
      : `${row.name}, ${row.setsDone} of ${row.planned} ${row.planned === 1 ? 'set' : 'sets'}${row.done ? ', done' : ''}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ gap: 12, paddingVertical: 8, ...dividerStyle(tokens, color('rule')) }}
      className="flex-row items-center">
      <View
        style={{ width: 52, height: 52, borderRadius: tokens.radius, backgroundColor: color(tokens.diagramBg), opacity: swapped ? 0.5 : 1 }}
        className="items-center justify-center">
        <Diagram
          patternId={patternId}
          stroke={color(row.done ? 'inkFaint' : 'ink')}
          accent={color(row.done ? 'inkFaint' : 'diagramGear')}
          size={44}
        />
      </View>

      <View style={{ gap: 3 }} className="min-w-0 flex-1">
        <ThemedText
          weight={row.live ? 700 : 600}
          size={17}
          tone={quiet}
          style={{ textDecorationLine: swapped ? 'line-through' : 'none' }}>
          {row.name}
        </ThemedText>
        <ThemedText num size={14} tone={offPlan ? 'changed' : 'inkMuted'} numberOfLines={1}>{row.sub}</ThemedText>
      </View>

      <View style={{ gap: 4 }} className="items-end">
        {row.load ? (
          <ThemedText
            num
            weight={800}
            size={tokens.rowLoadSize}
            tone={offPlan && !row.done ? 'changed' : quiet}
            numberOfLines={1}
            style={{ lineHeight: tokens.rowLoadSize }}>
            {row.load.value}
            {row.load.unit ? (
              <ThemedText num weight={500} size={13} tone="inkMuted"> {row.load.unit}</ThemedText>
            ) : null}
          </ThemedText>
        ) : null}
        <View style={{ gap: 3 }} className="flex-row">
          {row.beads.map((logged, i) => (
            <View
              key={i}
              style={{
                width: 12,
                height: 4,
                borderRadius: 2,
                backgroundColor: color(logged ? (offPlan ? 'changed' : row.done ? 'inkMuted' : 'ink') : 'rule'),
              }}
            />
          ))}
        </View>
      </View>
    </Pressable>
  );
}
