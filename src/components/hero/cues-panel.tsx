import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { TEXT_ROW_SLOP } from '@/components/ui/hit-slop';
import type { MovementPattern } from '@/data';

/**
 * Last on the card and collapsed: cues stop being read after a few weeks and should
 * not cost space between the user and the set. The open state is the panel's own.
 */
export function CuesPanel({
  pattern,
  romCues,
}: {
  pattern: MovementPattern;
  romCues: readonly string[];
}) {
  const [showCues, setShowCues] = useState(false);

  return (
    <View>
      <Pressable onPress={() => setShowCues((s) => !s)} hitSlop={TEXT_ROW_SLOP}>
        <Text className="text-sm font-bold text-ink/60">{showCues ? '− Cues' : '+ Cues'}</Text>
      </Pressable>

      {showCues ? (
        <View className="mt-2 gap-2 rounded-control border-[2.5px] border-ink bg-surface-strong p-3">
          <Text className="text-[11px] font-bold tracking-wider text-ink/50">SPOT IT</Text>
          <Text className="text-sm font-medium text-ink">{pattern.spotIt}</Text>

          <Text className="mt-1 text-[11px] font-bold tracking-wider text-ink/50">FORM</Text>
          {[...romCues, ...pattern.cues].map((cue, i) => (
            <View key={i} className="flex-row gap-2">
              <Text className="text-sm font-black text-action">·</Text>
              <Text className="flex-1 text-sm font-medium text-ink">{cue}</Text>
            </View>
          ))}

          <Pressable onPress={() => Linking.openURL(pattern.youtube)} hitSlop={TEXT_ROW_SLOP}>
            <Text className="mt-1 text-sm font-bold text-action">Watch on YouTube ↗</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
