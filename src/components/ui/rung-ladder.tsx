import * as Haptics from 'expo-haptics';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { DEFAULT_LINE_BOX, KEY_GLYPH_SCALE } from '@/components/ui/type-scale';
import { getImplement, nextRung, prevRung, rungWindow, type ImplementId } from '@/data';

/** How much of the rack to show either side of where you are. */
const BEFORE = 3;
const AFTER = 3;

/**
 * The track's shape, stated once so its height can be derived rather than asserted.
 *
 * These are the sizes the ticks are *drawn* at — `h-8`, `h-6`, `h-4` in the markup —
 * plus the label's own type size. The track used to be a flat `h-14`, which is what
 * these happen to add up to at normal font size and nothing at all at any other.
 */
const LABEL_PX = 11;
const LABEL_GAP = 4;
const TALLEST_TICK = 32;

/** The designed height, kept exactly, so nothing moves at normal font size. */
const TRACK_MIN = 56;

/**
 * How tall the track has to be for the label to sit above the tallest tick without
 * either one giving way.
 *
 * Below ~1.45× this is just the designed 56dp — the label has room to spare and the
 * ladder looks exactly as drawn. Past that the track grows instead of the label
 * being capped, which is why this control no longer carries a
 * `maxFontSizeMultiplier`: the earlier version pinned the height and shrank the
 * type, and this is the same trade taken the other way.
 */
const trackHeight = (fontScale: number) =>
  Math.max(TRACK_MIN, Math.ceil(LABEL_PX * DEFAULT_LINE_BOX * fontScale) + LABEL_GAP + TALLEST_TICK);

/**
 * The load ladder — the spine of the Hero card.
 *
 * This **is** the weight control, not a readout next to one. A free slider was
 * rejected outright: it would let a thumb land between two plates and then have
 * to lie about where it stopped. Here the only positions that exist are rungs
 * this gym actually owns, so the control cannot express a weight you could not
 * load.
 *
 * The ladder is also the progress display. `mark` puts a fixed tick on the track
 * for the weight the plan asked for, so moving up is *spatial* — you slide past
 * the mark rather than reading two numbers and doing the subtraction. (Last
 * week's actual load would be the truer mark, but the app has no history to hand
 * inside a card; the plan's target is derived from it and is what is available.)
 *
 * `rungWindow` may return fewer rungs than asked for at the bottom of the rack.
 * The ticks are laid out with `flex-1` so a short window simply draws fewer,
 * wider ticks — the bottom of the rack looks like the bottom of the rack.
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
    Haptics.selectionAsync();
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
                // Ticks are thin but the finger is not: the Pressable takes the
                // full height and an equal share of the width, so the target is
                // a column you can hit, not a 3px line.
                className="h-full flex-1 items-center justify-end">
                <Text
                  className={`mb-1 text-[11px] font-bold ${
                    current ? 'text-ink' : marked ? 'text-mark' : 'text-transparent'
                  }`}
                  numberOfLines={1}>
                  {rung}
                </Text>
                <View
                  className={`w-[3px] rounded-full ${
                    current ? 'h-8 bg-state' : marked ? 'h-6 bg-mark' : 'h-4 bg-ink/30'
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

      {/* The one line on screen that says what the number *means* — one dumbbell
          or every plate on the bar. A set logged against the wrong basis is
          unreadable later, and week 2 produced exactly that. */}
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
      // 48dp: the minimum target that survives being tapped mid-set with tired
      // hands. Everything else in the row may shrink; these do not. Painted at
      // the minimum already, so no hitSlop — see `ui/hit-slop.ts`.
      className="h-12 w-12 items-center justify-center rounded-control border-[3px] border-ink bg-chip active:bg-state">
      {/* The key stays 48dp at any font size, so the glyph is what gives — the
          alternative is a target that grows past the thumb it was sized for. */}
      <Text
        className="text-2xl font-black leading-none text-ink"
        maxFontSizeMultiplier={KEY_GLYPH_SCALE}>
        {glyph}
      </Text>
    </Pressable>
  );
}
