import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/ui/themed-text';
import type { Tile, TileState } from '@/store/week';
import { useLook } from '@/theme/look';
import { paint } from '@/theme/looks';

const AnimatedTxt = Animated.createAnimatedComponent(ThemedText);

/** The bar across a started tile, which the fill rises from. */
const BAR = 5;
const LAND = { duration: 260, easing: Easing.out(Easing.cubic) };
/** A day finished on Logging fills once Week has slid back in, not under it. */
const AFTER_RETURN_MS = 280;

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
 * Each tile is drawn in its own day's ink.
 */
export function DayStrip({
  week,
  tiles,
  selected,
  onSelect,
  shown = true,
  reduceMotion = false,
}: {
  /** The week the tiles belong to: a day of another week is never "just done". */
  week: number;
  tiles: Tile[];
  selected: number;
  onSelect: (dayNumber: number) => void;
  /** Week is the screen in front; false while Logging covers it. */
  shown?: boolean;
  /** The phone's reduce-motion setting: a finished day is then simply done. */
  reduceMotion?: boolean;
}) {
  const { scheme, tokens, size, color } = useLook();
  // The days that turned done while the strip was drawn, keyed `week:day`; true when
  // that happened out of sight. A tile already done when it first appears just is.
  const [landing, setLanding] = useState<Record<string, boolean>>({});
  // The states last drawn, compared during render (not in an effect) so the tile is
  // never drawn full for a frame and then emptied.
  const sig = `${week}|${tiles.map((t) => `${t.dayNumber}:${t.state}`).join(',')}`;
  const [last, setLast] = useState({ sig, week, states: new Map(tiles.map((t) => [t.dayNumber, t.state])) });
  if (last.sig !== sig) {
    const turned: Record<string, boolean> = {};
    if (last.week === week) {
      for (const t of tiles) {
        const before = last.states.get(t.dayNumber);
        if (before !== undefined && before !== 'done' && t.state === 'done') turned[`${week}:${t.dayNumber}`] = !shown;
      }
    }
    setLast({ sig, week, states: new Map(tiles.map((t) => [t.dayNumber, t.state])) });
    if (Object.keys(turned).length > 0) setLanding((l) => ({ ...l, ...turned }));
  }

  return (
    <View accessibilityRole="tablist" style={{ marginTop: 14, gap: size.stripGap }} className="flex-row">
      {tiles.map((t) => {
        const isSelected = t.dayNumber === selected;
        // The tile's own colour: its day's ink.
        const tc = paint('action', scheme, t.tint);
        const drawn: Record<TileState, { ring: [number, string] | null; fg: string }> = {
          done: { ring: null, fg: paint('actionInk', scheme, t.tint) },
          started: { ring: [2, tc], fg: color('ink') },
          planned: { ring: [1.5, tc], fg: color('ink') },
          none: { ring: [1, color('rule')], fg: color('inkMuted') },
          planning: { ring: null, fg: tc },
          failed: { ring: [1.5, color('changed')], fg: color('changed') },
          rest: { ring: null, fg: color('inkFaint') },
        };
        const { ring, fg } = drawn[t.state];
        const key = `${week}:${t.dayNumber}`;
        const lands = t.state === 'done' && key in landing && !reduceMotion;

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
            {lands ? (
              <LandingTile
                key="landing"
                dayNumber={t.dayNumber}
                width={size.tileWidth}
                height={size.tileHeight}
                radius={tokens.tileRadius}
                fill={tc}
                from={color('ink')}
                to={fg}
                shown={shown}
                late={landing[key]}
              />
            ) : (
            <View
              key={t.state}
              style={{
                width: size.tileWidth,
                height: size.tileHeight,
                borderRadius: tokens.tileRadius,
                backgroundColor: t.state === 'done' ? tc : 'transparent',
                boxShadow: ring ? `inset 0 0 0 ${ring[0]}px ${ring[1]}` : undefined,
                ...(t.state === 'planning'
                  ? { borderWidth: 1.5, borderStyle: 'dashed' as const, borderColor: tc }
                  : {}),
              }}
              className="items-center justify-center overflow-hidden">
              <ThemedText num weight={800} size={22} style={{ color: fg }}>{t.dayNumber}</ThemedText>
              {t.state === 'started' ? (
                <View
                  style={{ height: 5, width: `${t.progress * 100}%`, backgroundColor: tc }}
                  className="absolute bottom-0 left-0"
                />
              ) : null}
            </View>
            )}
            <ThemedText weight={isSelected ? 700 : 500} size={12} tone={isSelected ? 'ink' : 'inkMuted'} numberOfLines={1}>
              {t.label}
            </ThemedText>
            <View
              style={{
                width: 20,
                height: 3,
                borderRadius: 2,
                backgroundColor: isSelected ? color(tokens.linkText) : 'transparent',
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * A day just finished: the bar of how far rises to fill the tile in its ink, and the
 * number turns to the ink's text colour as the fill passes it. The one moment the app
 * spends motion on (design-principles 14). It waits while Week is out of sight.
 */
function LandingTile({
  dayNumber,
  width,
  height,
  radius,
  fill,
  from,
  to,
  shown,
  late,
}: {
  dayNumber: number;
  width: number;
  height: number;
  radius: number;
  fill: string;
  from: string;
  to: string;
  shown: boolean;
  /** It turned done while Week was covered: start once the screen has slid back. */
  late: boolean;
}) {
  const p = useSharedValue(0);

  useEffect(() => {
    if (shown) p.value = withDelay(late ? AFTER_RETURN_MS : 0, withTiming(1, LAND));
  }, [shown, late, p]);

  const rise = useAnimatedStyle(() => ({ height: BAR + (height - BAR) * p.value }));
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(p.value, [0.45, 0.75], [from, to]) }));

  return (
    <View
      testID={`landing-${dayNumber}`}
      style={{ width, height, borderRadius: radius, boxShadow: `inset 0 0 0 2px ${fill}` }}
      className="items-center justify-center overflow-hidden">
      <Animated.View style={[{ backgroundColor: fill }, rise]} className="absolute bottom-0 left-0 right-0" />
      <AnimatedTxt num weight={800} size={22} style={ink}>
        {dayNumber}
      </AnimatedTxt>
    </View>
  );
}
