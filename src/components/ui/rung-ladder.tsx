import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { DEFAULT_LINE_BOX, KEY_GLYPH_SCALE } from '@/components/ui/type-scale';
import { getImplement, nextRung, prevRung, rungWindow, type ImplementId } from '@/data';

/** How much of the rack to show either side of where you are. */
const BEFORE = 3;
const AFTER = 3;

/**
 * The track's shape, so its height is derived rather than asserted: the sizes the
 * ticks are drawn at (`h-8`, `h-6`, `h-4` below) plus the label's type size.
 */
const LABEL_PX = 11;
const LABEL_GAP = 4;
const TALLEST_TICK = 32;

/** The designed height, kept exactly, so nothing moves at normal font size. */
const TRACK_MIN = 56;

/**
 * How tall the track must be for the label to sit above the tallest tick. Below
 * ~1.45x font scale this is the designed 56dp; past that the track grows rather than
 * the label being capped.
 */
const trackHeight = (fontScale: number) =>
  Math.max(TRACK_MIN, Math.ceil(LABEL_PX * DEFAULT_LINE_BOX * fontScale) + LABEL_GAP + TALLEST_TICK);

/**
 * The load ladder, the spine of the Hero card: the weight control itself, not a
 * readout beside one. Only rungs the gym owns exist as positions, so it cannot
 * express a weight that could not be loaded (a free slider could land between two
 * plates).
 *
 * It doubles as the progress display: `mark` puts a fixed tick on the track for the
 * plan's target weight, so moving up is spatial rather than two numbers to subtract.
 *
 * `rungWindow` may return fewer rungs than asked for at the bottom of the rack; the
 * `flex-1` ticks then draw fewer, wider ticks.
 */
export function RungLadder({
  implement,
  value,
  onChange,
  mark,
}: {
  implement: ImplementId;
  value: number;
  onChange: (next: number) => void;
  /** The plan's target, drawn as a fixed reference tick. */
  mark?: number | null;
}) {
  const { rungs, currentIndex } = rungWindow(implement, value, BEFORE, AFTER);
  const { label } = getImplement(implement);
  const { fontScale } = useWindowDimensions();

  const go = (next: number) => {
    if (next === value) return;
    onChange(next);
  };

  return (
    <View className="gap-1.5">
      <View className="flex-row items-center gap-2">
        <LadderKey
          glyph="−"
          label={`decrease ${label || 'weight'}`}
          onPress={() => go(prevRung(implement, value))}
        />

        <View style={{ height: trackHeight(fontScale) }} className="flex-1 flex-row items-end">
          {rungs.map((rung, i) => {
            const current = i === currentIndex;
            const marked = mark != null && rung === mark;

            return (
              <Pressable
                key={rung}
                onPress={() => go(rung)}
                accessibilityRole="button"
                accessibilityState={{ selected: current }}
                accessibilityLabel={`${rung} kilograms`}
                // Thin ticks, but the Pressable takes the full height and an equal
                // share of the width, so the target is a column rather than a 3px line.
                className="h-full flex-1 items-center justify-end">
                <Text
                  className={`mb-1 text-[11px] font-bold ${
                    current ? 'text-ink' : marked ? 'text-ink-muted' : 'text-transparent'
                  }`}
                  numberOfLines={1}>
                  {rung}
                </Text>
                <View
                  className={`w-[3px] rounded-full ${
                    current ? 'h-8 bg-action' : marked ? 'h-6 bg-ink-muted' : 'h-4 bg-ink/30'
                  }`}
                />
              </Pressable>
            );
          })}
        </View>

        <LadderKey
          glyph="+"
          label={`increase ${label || 'weight'}`}
          onPress={() => go(nextRung(implement, value))}
        />
      </View>

      {/* Says what the number means (one dumbbell or every plate on the bar); a set
          logged against the wrong basis is unreadable later. */}
      {label ? <Text className="text-center text-[10px] font-bold text-ink/50">{label}</Text> : null}
    </View>
  );
}

function LadderKey({
  glyph,
  label,
  onPress,
}: {
  glyph: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      // 48dp, the minimum target that survives a tired thumb mid-set. Painted at the
      // minimum already, so no hitSlop (see `ui/hit-slop.ts`).
      className="h-12 w-12 items-center justify-center rounded-control border-[3px] border-ink bg-surface-strong active:bg-action">
      {/* The key stays 48dp at any font size, so the glyph scales down instead. */}
      <Text
        className="text-2xl font-black leading-none text-ink"
        maxFontSizeMultiplier={KEY_GLYPH_SCALE}>
        {glyph}
      </Text>
    </Pressable>
  );
}
