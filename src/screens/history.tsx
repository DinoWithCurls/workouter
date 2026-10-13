import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWeeks } from '@/api/query';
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
  const { tokens, color, font } = useLook();
  const weeks = useWeeks();
  const current = useStore().plan?.week;
  const rows = historyWeeks(weeks.data, current);
  const headRule = tokens.headRule ? { borderBottomWidth: tokens.headRule, borderColor: color('ink') } : {};
  const body = { ...font('text', 400), fontSize: 15, lineHeight: 22, color: color('inkMuted') };

  const open = (w: HistoryWeek) =>
    w.current ? navigation.navigate('Tabs', { screen: 'Week' }) : navigation.navigate('HistoryWeek', { week: w.week });

  return (
    <SafeAreaView className="flex-1 bg-ground" edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: 20 }}>
        <View style={{ minHeight: 52, ...headRule }} className="justify-center">
          <Text
            accessibilityRole="header"
            style={{
              ...font('text', tokens.titleFw, tokens.titleW),
              fontSize: tokens.titleFs,
              lineHeight: tokens.titleFs * 1.1,
              letterSpacing: -0.01 * tokens.titleFs,
              color: color('ink'),
            }}>
            History
          </Text>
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
                    <Text style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 20, color: color('ink') }}>
                      Week {w.week}
                    </Text>
                    {w.kind ? (
                      <Text style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>{w.kind}</Text>
                    ) : null}
                    {w.current ? (
                      <Text style={{ ...font('text', 700), fontSize: 13, color: color(tokens.sigText) }}>this week</Text>
                    ) : null}
                  </View>
                  <Text style={{ ...font('num', 400), fontSize: 14, color: color('inkMuted') }}>{w.line}</Text>
                </View>
                <Text style={{ ...font('text', 400), fontSize: 20, color: color('inkMuted') }}>›</Text>
              </Pressable>
            ))}
          </View>
        ) : weeks.isError ? (
          <View style={{ marginTop: 16, gap: 8 }}>
            <Text style={body}>Can’t reach the server, and this phone hasn’t read your weeks yet.</Text>
            <Pressable onPress={() => void weeks.refetch()} accessibilityRole="button" style={{ height: 48 }} className="justify-center self-start">
              <Text style={{ ...font('text', 700), fontSize: 15, color: color('ink') }}>Try again</Text>
            </Pressable>
          </View>
        ) : weeks.isSuccess ? (
          <Text style={{ ...body, marginTop: 16 }}>No weeks yet. A week shows up here once it’s planned.</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
