import { useNavigation } from '@react-navigation/native';
import { Pressable, Text, View } from 'react-native';

import { PulseDot } from '@/components/ui/pulse-dot';
import { lineShown, planningLine } from '@/store/planning';
import { useDayInfo, useJobOutcome } from '@/sync/planning';
import { useLook } from '@/theme/look';
import { paint } from '@/theme/looks';

/**
 * A day the planner is working on, has finished and not been looked over, or has
 * stopped on: one line under the day strip. Tapping opens the steps (Planning) or, once
 * it is ready, the plan (Review). A day of a later week says so ("Week 8 · Day 1").
 */
export function PlanningLine({ week, day }: { week: number; day: number }) {
  const navigation = useNavigation();
  const { look, scheme, tokens, color, font } = useLook();
  const { entry, status, outcome } = useJobOutcome(week, day);
  const info = useDayInfo(week, day, status);

  if (!entry || !lineShown(entry, outcome, info.serverDay)) return null;

  const line = planningLine(outcome, info);
  // Day colour draws each line in its own day's hue, not the selected day's.
  const hue = line.stopped ? color('changed') : look === 'day' ? paint('action', look, scheme, info.tint) : color(tokens.sigText);

  return (
    <Pressable
      onPress={() => navigation.navigate(line.opens, { week, day })}
      accessibilityRole="button"
      accessibilityLabel={`${line.head}. ${line.text}`}
      style={{
        minHeight: 56,
        marginTop: 10,
        paddingVertical: 10,
        paddingHorizontal: 14,
        gap: 12,
        borderRadius: tokens.r,
        backgroundColor: color(tokens.planBg),
        boxShadow: tokens.chipBd ? `inset 0 0 0 1px ${color('rule')}` : undefined,
      }}
      className="flex-row items-center">
      {line.live ? (
        <PulseDot color={hue} />
      ) : (
        <View style={{ width: 10, height: 10, borderRadius: 5, boxShadow: `inset 0 0 0 2px ${hue}` }} />
      )}
      <View style={{ gap: 2 }} className="min-w-0 flex-1">
        <Text style={{ ...font('text', 700), fontSize: 14, color: hue }}>{line.head}</Text>
        <Text numberOfLines={2} style={{ ...font('text', 400), fontSize: 15, lineHeight: 20, color: color('ink') }}>
          {line.text}
        </Text>
      </View>
      <Text style={{ ...font('text', 400), fontSize: 20, color: color('inkMuted') }}>›</Text>
    </Pressable>
  );
}
