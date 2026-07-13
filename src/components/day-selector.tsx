import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Plan } from '@/schema';
import { WeekDraft, isDayComplete } from '@/store/log';
import { dayNumberForDate, weekdayLabelForDay } from '@/store/days';
import { useTheme } from '@/theme/use-theme';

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
  const { colors, shape, type } = useTheme();
  const today = dayNumberForDate();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      {plan.days.map((day) => {
        const isSelected = day.dayNumber === selected;
        const complete = isDayComplete(plan, draft, day.dayNumber);
        const isToday = day.dayNumber === today;

        return (
          <Pressable
            key={day.dayNumber}
            onPress={() => {
              Haptics.selectionAsync();
              onSelect(day.dayNumber);
            }}
            style={[
              styles.pill,
              {
                borderRadius: shape.lg,
                backgroundColor: isSelected ? colors.primaryContainer : colors.surfaceContainer,
                borderColor: isToday && !isSelected ? colors.primary : 'transparent',
                borderWidth: isToday && !isSelected ? 1 : 0,
              },
            ]}>
            <View style={styles.pillTop}>
              <Text
                style={[
                  type.labelSmall,
                  { color: isSelected ? colors.onPrimaryContainer : colors.onSurfaceVariant },
                ]}>
                {weekdayLabelForDay(day.dayNumber).toUpperCase()} · DAY {day.dayNumber}
              </Text>
              {complete ? (
                <Text style={[type.labelSmall, { color: isSelected ? colors.onPrimaryContainer : colors.primary }]}>
                  ✓
                </Text>
              ) : null}
            </View>

            <Text
              style={[
                type.titleSmall,
                { color: isSelected ? colors.onPrimaryContainer : colors.onSurface },
              ]}
              numberOfLines={1}>
              {day.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingHorizontal: 16, paddingVertical: 4 },
  pill: { paddingHorizontal: 14, paddingVertical: 10, minWidth: 132, gap: 2 },
  pillTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
});
