import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, LayoutAnimationConfig, withTiming } from 'react-native-reanimated';

import type { Bead } from '@/store/logging';
import { useLook } from '@/theme/look';

const GAP = 6;
const GUTTERS = 32;
const EASE = Easing.out(Easing.ease);

/** A newly logged set rises into place. */
const landed = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 8 }] },
    animations: {
      opacity: withTiming(1, { duration: 220, easing: EASE }),
      transform: [{ translateY: withTiming(0, { duration: 220, easing: EASE }) }],
    },
  };
};

/**
 * The sets of one exercise as a row of beads: logged, being corrected, now, and
 * still to come. Four fit across; more scroll, and the row follows the newest.
 * Tapping a logged bead corrects it.
 */
export function Beads({
  beads,
  onPick,
  reduceMotion,
}: {
  beads: Bead[];
  onPick: (index: number) => void;
  reduceMotion: boolean;
}) {
  const { look, tokens, color, font } = useLook();
  // The row spans the screen less its 16 dp gutters (SPEC §7), known on the first
  // frame; measuring it instead drew the beads squeezed for a frame on every page.
  const width = useWindowDimensions().width - GUTTERS;
  const scroll = useRef<ScrollView>(null);

  const logged = beads.filter((b) => b.kind === 'logged' || b.kind === 'editing').length;
  // Follow the newest set, as the row grows past four.
  useEffect(() => {
    scroll.current?.scrollToEnd({ animated: !reduceMotion });
  }, [logged, reduceMotion]);

  const beadWidth = (width - GAP * 3) / 4;

  return (
    <View style={{ marginTop: 16 }}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: GAP, minWidth: width }}>
        {/* Sets already there when the exercise opens appear as they are; only a set
            logged while it is open lands with the animation. */}
        <LayoutAnimationConfig skipEntering>
          {beads.map((b, i) => {
            const tap = b.kind === 'logged' || b.kind === 'editing';
            const bg = b.kind === 'logged' ? 'surfaceStrong' : b.kind === 'editing' ? 'action' : 'transparent';
            const fg =
              b.kind === 'logged'
                ? color('ink')
                : b.kind === 'editing'
                  ? color('actionInk')
                  : b.kind === 'now'
                    ? color(tokens.sigText)
                    : color('inkFaint');
            const ring =
              b.kind === 'now'
                ? `inset 0 0 0 2px ${color(look === 'ledger' ? 'ink' : tokens.sigText)}`
                : b.kind === 'upcoming'
                  ? `inset 0 0 0 1px ${color('rule')}`
                  : undefined;
            const isNewest = b.kind === 'logged' && i === logged - 1;

            return (
              <Animated.View
                key={`${i}:${b.kind === 'logged' ? b.value : b.kind}`}
                entering={isNewest && !reduceMotion ? landed : undefined}
                style={{ flexGrow: 1, flexShrink: 0, flexBasis: beadWidth, minWidth: beadWidth }}>
                <Pressable
                  onPress={tap ? () => onPick(i) : undefined}
                  disabled={!tap}
                  accessibilityRole={tap ? 'button' : 'text'}
                  accessibilityLabel={`${b.label}, ${b.value}`}
                  accessibilityHint={b.kind === 'logged' ? 'Correct or remove this set' : undefined}
                  style={{
                    height: 54,
                    borderRadius: tokens.r,
                    backgroundColor: color(bg),
                    boxShadow: ring,
                  }}
                  className="items-center justify-center">
                  <Text style={{ ...font('text', 600), fontSize: 12, lineHeight: 13, opacity: 0.85, color: fg }}>
                    {b.label}
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    style={{ ...font('num', 700, tokens.loadW), fontSize: 19, lineHeight: 21, color: fg }}>
                    {b.value}
                  </Text>
                </Pressable>
              </Animated.View>
            );
          })}
        </LayoutAnimationConfig>
      </ScrollView>
    </View>
  );
}
