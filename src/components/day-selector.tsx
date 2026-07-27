import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Plan } from '@/schema';
import { WeekDraft, isDayComplete } from '@/store/log';

export function DaySelector({
  plan,
  draft,
  selected,
  onSelect,
}: {
  plan: Plan;
  draft: WeekDraft;
  selected: number;
  onSelect: (dayNumber: number) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // ScrollView's base style is `{ flexGrow: 1, flexShrink: 1 }` whatever you
      // pass. flexGrow: 0 stops it competing with the day list below for the
      // remaining vertical space (without it they roughly halve the screen).
      // flexShrink: 0 matters on short screens: once the column overflows, the
      // two ScrollViews are the only children that can shrink (RN Views default
      // to flexShrink: 0), and a horizontal strip has no vertical scroll to
      // absorb the loss -- it just clips the cards at the bottom. The list below
      // scrolls, so it is the one that should take the squeeze.
      style={{ flexGrow: 0, flexShrink: 0 }}
      contentContainerStyle={{ alignItems: 'flex-start', gap: 8, paddingHorizontal: 16, paddingVertical: 4 }}>
      {plan.days.map((day) => {
        const isSelected = day.dayNumber === selected;
        const complete = isDayComplete(plan, draft, day.dayNumber);

        return (
          <Pressable
            key={day.dayNumber}
            onPress={() => {
              Haptics.selectionAsync();
              onSelect(day.dayNumber);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            className={`min-w-[128px] gap-0.5 rounded-control border-[3px] border-ink px-3 py-2 ${
              isSelected ? 'bg-state' : 'bg-surface'
            }`}>
            <View className="flex-row justify-between gap-1.5">
              <Text className="text-[10px] font-bold tracking-wider text-ink/60">
                DAY {day.dayNumber}
              </Text>
              {complete ? <Text className="text-[10px] font-black text-ink">✓</Text> : null}
            </View>

            <Text className="text-sm font-black text-ink" numberOfLines={1}>
              {day.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
