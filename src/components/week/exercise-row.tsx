import { Pressable, Text, View } from 'react-native';

import { Diagram } from '@/components/diagrams';
import type { Row } from '@/store/week';
import { useLook } from '@/theme/look';
import { sepLineStyle } from '@/theme/looks';

/**
 * One exercise on Week: its diagram, the name, the sets so far (or the target), and
 * on the right the planned load over a bead per set. A done row goes quiet; the row
 * being trained is set heavier.
 */
export function ExerciseRow({ patternId, row, onPress }: { patternId: string; row: Row; onPress: () => void }) {
  const { tokens, color, font } = useLook();
  const quiet = row.done ? color('inkMuted') : color('ink');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${row.name}, ${row.setsDone} of ${row.planned} ${row.planned === 1 ? 'set' : 'sets'}${row.done ? ', done' : ''}`}
      style={{ gap: 12, paddingVertical: 8, ...sepLineStyle(tokens, color('rule')) }}
      className="flex-row items-center">
      <View
        style={{ width: 52, height: 52, borderRadius: tokens.r, backgroundColor: color(tokens.diagBg) }}
        className="items-center justify-center">
        <Diagram
          patternId={patternId}
          stroke={color(row.done ? 'inkFaint' : 'ink')}
          accent={color(row.done ? 'inkFaint' : 'diagramGear')}
          size={44}
        />
      </View>

      <View style={{ gap: 3 }} className="min-w-0 flex-1">
        <Text style={{ ...font('text', row.live ? 700 : 600, tokens.headW), fontSize: 17, color: quiet }}>
          {row.name}
        </Text>
        <Text numberOfLines={1} style={{ ...font('num', 400), fontSize: 14, color: color('inkMuted') }}>
          {row.sub}
        </Text>
      </View>

      <View style={{ gap: 4 }} className="items-end">
        {row.load ? (
          <Text numberOfLines={1} style={{ ...font('num', 800, tokens.loadW), fontSize: tokens.loadFs, lineHeight: tokens.loadFs, color: quiet }}>
            {row.load.value}
            {row.load.unit ? (
              <Text style={{ ...font('num', 500), fontSize: 13, color: color('inkMuted') }}> {row.load.unit}</Text>
            ) : null}
          </Text>
        ) : null}
        <View style={{ gap: 3 }} className="flex-row">
          {row.beads.map((logged, i) => (
            <View
              key={i}
              style={{
                width: 12,
                height: 4,
                borderRadius: 2,
                backgroundColor: color(logged ? (row.done ? 'inkMuted' : 'ink') : 'rule'),
              }}
            />
          ))}
        </View>
      </View>
    </Pressable>
  );
}
