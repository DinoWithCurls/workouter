import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWeeks } from '@/api/query';
import { isRefused, REFUSED_LINE } from '@/api/refused';
import { Button } from '@/components/ui/button';
import { ThemedText } from '@/components/ui/themed-text';
import { historyWeeks, type HistoryWeek } from '@/store/history';
import { useStore } from '@/store/store';
import { dividerStyle } from '@/theme/looks';
import { useLook } from '@/theme/look';

/**
 * Every plan week the server holds, newest first: the phase, days trained and sets.
 * The week the Week tab shows is tagged "this week" and opens there; any other opens
 * its detail. A plan week can take two or three calendar weeks to train; this counts
 * plan weeks. The rules live in `src/store/history.ts`.
 */
export default function HistoryScreen() {
  const navigation = useNavigation();
  const { tokens, color } = useLook();
  const weeks = useWeeks();
  const current = useStore().plan?.week;
  const rows = historyWeeks(weeks.data, current);
  const titleRule = tokens.titleRule ? { borderBottomWidth: tokens.titleRule, borderColor: color('ink') } : {};
  const body = { size: 15, tone: 'inkMuted', style: { lineHeight: 22 } } as const;

  const open = (w: HistoryWeek) =>
    w.current ? navigation.navigate('Tabs', { screen: 'Week' }) : navigation.navigate('HistoryWeek', { week: w.week });

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 20 }}>
        <View style={{ minHeight: 52, ...titleRule }} className="justify-center">
          <ThemedText
            accessibilityRole="header"
            weight={tokens.titleWeight}
            size={tokens.titleSize}
            tone="ink"
            style={{ lineHeight: tokens.titleSize * 1.1, letterSpacing: -0.01 * tokens.titleSize }}>
            History
          </ThemedText>
        </View>

        {rows.length > 0 ? (
          <View
            style={{
              marginTop: 12,
              borderRadius: tokens.radiusLarge,
              paddingVertical: tokens.listPadding[0],
              paddingHorizontal: tokens.listPadding[1],
              backgroundColor: color(tokens.listBg),
            }}>
            {rows.map((w) => (
              <Pressable
                key={w.week}
                onPress={() => open(w)}
                accessibilityRole="button"
                accessibilityLabel={`Week ${w.week}${w.kind ? `, ${w.kind}` : ''}${w.current ? ', this week' : ''}. ${w.line}`}
                style={{ minHeight: 72, paddingVertical: 10, gap: 12, ...dividerStyle(tokens, color('rule')) }}
                className="flex-row items-center justify-between">
                <View style={{ gap: 3 }} className="flex-shrink">
                  <View style={{ gap: 8 }} className="flex-row items-baseline">
                    <ThemedText weight={tokens.titleWeight} size={20} tone="ink">
                      Week {w.week}
                    </ThemedText>
                    {w.kind ? <ThemedText size={15} tone="inkMuted">{w.kind}</ThemedText> : null}
                    {w.current ? <ThemedText weight={700} size={13} tone={tokens.linkText}>this week</ThemedText> : null}
                  </View>
                  <ThemedText num size={14} tone="inkMuted">{w.line}</ThemedText>
                </View>
                <ThemedText size={20} tone="inkMuted">›</ThemedText>
              </Pressable>
            ))}
          </View>
        ) : weeks.isError ? (
          <View style={{ marginTop: 16, gap: 8 }}>
            <ThemedText {...body}>
              {isRefused(weeks.error) ? REFUSED_LINE : 'Can’t reach the server, and this phone hasn’t read your weeks yet.'}
            </ThemedText>
            <Button label="Try again" onPress={() => void weeks.refetch()} className="self-start" />
          </View>
        ) : weeks.isSuccess ? (
          <ThemedText {...body} style={{ ...body.style, marginTop: 16 }}>No weeks yet. A week shows up here once it’s planned.</ThemedText>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
