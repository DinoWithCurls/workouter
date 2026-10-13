import { Pressable, Text, View } from 'react-native';

import type { Tile, TileState } from '@/store/week';
import { useLook } from '@/theme/look';
import { paint } from '@/theme/looks';

/** What the tile is called aloud. */
const SAID: Record<TileState, string> = {
  done: 'done',
  started: 'started',
  planned: 'planned',
  none: 'not planned',
  planning: 'planning',
  failed: 'planning stopped',
  rest: 'rest',
};

/**
 * The week as seven tiles: done (filled), started (a heavier ring and a bar of how
 * far), planned (a ring), not planned (a faint ring), planning (dashed), stopped (in
 * the changed colour), rest (the number alone). The selected day is underlined.
 * Day colour draws each tile in its own day's hue; the other looks in ink.
 */
export function DayStrip({
  tiles,
  selected,
  onSelect,
}: {
  tiles: Tile[];
  selected: number;
  onSelect: (dayNumber: number) => void;
}) {
  const { look, scheme, tokens, size, color, font } = useLook();

  return (
    <View accessibilityRole="tablist" style={{ marginTop: 14, gap: size.stripGap }} className="flex-row">
      {tiles.map((t) => {
        const isSelected = t.dayNumber === selected;
        // The tile's own colour: its day's hue in Day colour, ink elsewhere.
        const tc = look === 'day' ? paint('action', look, scheme, t.tint) : color('ink');
        const planning = look === 'day' ? tc : color(tokens.sigText);
        const drawn: Record<TileState, { ring: [number, string] | null; fg: string }> = {
          done: { ring: null, fg: look === 'day' ? paint('actionInk', look, scheme, t.tint) : color('ground') },
          started: { ring: [2, tc], fg: color('ink') },
          planned: { ring: [1.5, tc], fg: color('ink') },
          none: { ring: [1, color('rule')], fg: color('inkMuted') },
          planning: { ring: null, fg: planning },
          failed: { ring: [1.5, color('changed')], fg: color('changed') },
          rest: { ring: null, fg: color('inkFaint') },
        };
        const { ring, fg } = drawn[t.state];

        return (
          <Pressable
            key={t.dayNumber}
            onPress={() => onSelect(t.dayNumber)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`Day ${t.dayNumber}, ${t.label}, ${SAID[t.state]}`}
            style={{ gap: 5, paddingBottom: 2 }}
            className="min-w-0 flex-1 items-center">
            {/* Keyed by state: Android leaves a tile blank when a dashed border is
                taken off a view in place (planning becoming planned or stopped). */}
            <View
              key={t.state}
              style={{
                width: size.tileW,
                height: size.tileH,
                borderRadius: tokens.tileR === 'circle' ? size.tileW / 2 : tokens.tileR,
                backgroundColor: t.state === 'done' ? tc : 'transparent',
                boxShadow: ring ? `inset 0 0 0 ${ring[0]}px ${ring[1]}` : undefined,
                ...(t.state === 'planning'
                  ? { borderWidth: 1.5, borderStyle: 'dashed' as const, borderColor: look === 'ledger' ? color('ink') : look === 'day' ? tc : color('action') }
                  : {}),
              }}
              className="items-center justify-center overflow-hidden">
              <Text style={{ ...font('num', 800, tokens.titleW), fontSize: 22, color: fg }}>{t.dayNumber}</Text>
              {t.state === 'started' ? (
                <View
                  style={{ height: 5, width: `${t.progress * 100}%`, backgroundColor: tc }}
                  className="absolute bottom-0 left-0"
                />
              ) : null}
            </View>
            <Text
              numberOfLines={1}
              style={{
                ...font('text', isSelected ? 700 : 500),
                fontSize: 12,
                color: color(isSelected ? 'ink' : 'inkMuted'),
              }}>
              {t.label}
            </Text>
            <View
              style={{
                width: 20,
                height: 3,
                borderRadius: 2,
                backgroundColor: isSelected ? color(tokens.sigText) : 'transparent',
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
