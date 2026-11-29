import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWeeks } from '@/api/query';
import { isRefused, REFUSED_LINE } from '@/api/refused';
import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/themed-text';
import { historyWeeks, type HistoryWeek } from '@/store/history';
import { useStore } from '@/store/store';
import { sepLineStyle } from '@/theme/looks';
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
  const headRule = tokens.headRule ? { borderBottomWidth: tokens.headRule, borderColor: color('ink') } : {};
  const body = { size: 15, tone: 'inkMuted', style: { lineHeight: 22 } } as const;

  const open = (w: HistoryWeek) =>
    w.current ? navigation.navigate('Tabs', { screen: 'Week' }) : navigation.navigate('HistoryWeek', { week: w.week });

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 20 }}>
        <View style={{ minHeight: 52, ...headRule }} className="justify-center">
          <Txt
            accessibilityRole="header"
            weight={tokens.titleFw}
            size={tokens.titleFs}
            tone="ink"
            style={{ lineHeight: tokens.titleFs * 1.1, letterSpacing: -0.01 * tokens.titleFs }}>
            History
          </Txt>
        </View>

        {rows.length > 0 ? (
          <View
            style={{
              marginTop: 12,
              borderRadius: tokens.rL,
              paddingVertical: tokens.listPad[0],
              paddingHorizontal: tokens.listPad[1],
              backgroundColor: color(tokens.listBg),
            }}>
            {rows.map((w) => (
              <Pressable
                key={w.week}
                onPress={() => open(w)}
                accessibilityRole="button"
                accessibilityLabel={`Week ${w.week}${w.kind ? `, ${w.kind}` : ''}${w.current ? ', this week' : ''}. ${w.line}`}
                style={{ minHeight: 72, paddingVertical: 10, gap: 12, ...sepLineStyle(tokens, color('rule')) }}
                className="flex-row items-center justify-between">
                <View style={{ gap: 3 }} className="flex-shrink">
                  <View style={{ gap: 8 }} className="flex-row items-baseline">
                    <Txt weight={tokens.titleFw} size={20} tone="ink">
                      Week {w.week}
                    </Txt>
                    {w.kind ? <Txt size={15} tone="inkMuted">{w.kind}</Txt> : null}
                    {w.current ? <Txt weight={700} size={13} tone={tokens.sigText}>this week</Txt> : null}
                  </View>
                  <Txt num size={14} tone="inkMuted">{w.line}</Txt>
                </View>
                <Txt size={20} tone="inkMuted">›</Txt>
              </Pressable>
            ))}
          </View>
        ) : weeks.isError ? (
          <View style={{ marginTop: 16, gap: 8 }}>
            <Txt {...body}>
              {isRefused(weeks.error) ? REFUSED_LINE : 'Can’t reach the server, and this phone hasn’t read your weeks yet.'}
            </Txt>
            <Button label="Try again" onPress={() => void weeks.refetch()} className="self-start" />
          </View>
        ) : weeks.isSuccess ? (
          <Txt {...body} style={{ ...body.style, marginTop: 16 }}>No weeks yet. A week shows up here once it’s planned.</Txt>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
