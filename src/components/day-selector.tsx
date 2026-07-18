import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Plan } from '@/schema';
import { dayNumberForDate, weekdayLabelForDay } from '@/store/days';
import { WeekDraft, isDayComplete } from '@/store/log';
import { makeStyles } from '@/theme/use-theme';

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
  const styles = useStyles();
  const today = dayNumberForDate();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scrollView}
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
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            style={[
              styles.pill,
              isSelected ? styles.pillSelected : styles.pillIdle,
              isToday && !isSelected && styles.pillToday,
            ]}>
            <View style={styles.pillTop}>
              <Text style={isSelected ? styles.metaOn : styles.metaOff}>
                {weekdayLabelForDay(day.dayNumber).toUpperCase()} · DAY {day.dayNumber}
              </Text>
              {complete ? (
                <Text style={isSelected ? styles.metaOn : styles.tick}>✓</Text>
              ) : null}
            </View>

            <Text style={isSelected ? styles.labelOn : styles.labelOff} numberOfLines={1}>
              {day.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors, shape, type }) => ({
  // ScrollView's own default style always includes flexGrow: 1, regardless of
  // whether a style prop is passed — without this override it competes with
  // the main content ScrollView below for the remaining vertical space,
  // roughly splitting the screen between the two.
  scrollView: { flexGrow: 0 },

  // alignItems must be explicit: the default 'stretch' let each pill grow to
  // whatever height the ScrollView was given, rather than sizing to its own
  // padding + text.
  row: { alignItems: 'flex-start', gap: 8, paddingHorizontal: 16, paddingVertical: 4 },

  pill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 132,
    gap: 2,
    borderRadius: shape.lg,
    // Held constant so that gaining the "today" outline doesn't resize the pill.
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pillIdle: { backgroundColor: colors.surfaceContainer },
  pillSelected: { backgroundColor: colors.primaryContainer },
  pillToday: { borderColor: colors.primary },

  pillTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },

  metaOn: { ...type.labelSmall, color: colors.onPrimaryContainer },
  metaOff: { ...type.labelSmall, color: colors.onSurfaceVariant },
  tick: { ...type.labelSmall, color: colors.primary },
  labelOn: { ...type.titleSmall, color: colors.onPrimaryContainer },
  labelOff: { ...type.titleSmall, color: colors.onSurface },
}));
