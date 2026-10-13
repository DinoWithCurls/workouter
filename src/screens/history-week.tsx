import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDayLog, useDayPlan, useWeek, useWeeks } from '@/api/query';
import type { Week } from '@/api/schema';
import { PageHeader } from '@/components/ui/page-header';
import { historyDay, weekKind, weekLine, type Tone } from '@/store/history';
import { sepLineStyle, type Paint } from '@/theme/looks';
import { useLook } from '@/theme/look';

export type HistoryWeekParams = { week: number };

const TONE: Record<Tone, Paint> = { ink: 'ink', changed: 'changed', muted: 'inkMuted', faint: 'inkFaint' };

/**
 * A past week, plan against done: each day, each exercise with what was done on the
 * right and the plan under it. Read-only: a bad week stays as it was, and a wrong
 * set is fixed in Logging.
 */
export default function HistoryWeekScreen({ route }: StaticScreenProps<HistoryWeekParams>) {
  const { week } = route.params;
  const navigation = useNavigation();
  const { tokens, color, font } = useLook();
  const { top, bottom } = useSafeAreaInsets();
  const view = useWeek(week);
  const row = useWeeks().data?.weeks.find((w) => w.week === week);
  const kind = row ? weekKind(row.phase) : null;
  // Rest days are left out unless something was logged on one.
  const days = view.data?.days.filter((d) => d.type !== 'rest' || d.log !== 'none') ?? [];

  return (
    <View style={{ paddingTop: top }} className="flex-1 bg-ground">
      <PageHeader back="History" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + bottom }}>
        <Text
          accessibilityRole="header"
          style={{ ...font('text', tokens.titleFw, tokens.headW), fontSize: 28, lineHeight: 32, color: color('ink') }}>
          Week {week}
          {kind ? ` · ${kind}` : ''}
        </Text>
        {row ? (
          <Text style={{ ...font('num', 400), marginTop: 4, fontSize: 15, color: color('inkMuted') }}>{weekLine(row)}</Text>
        ) : null}
        {view.isError && !view.data ? (
          <Text style={{ ...font('text', 400), marginTop: 20, fontSize: 15, lineHeight: 22, color: color('inkMuted') }}>
            Can’t reach the server, and this phone hasn’t read Week {week} yet.
          </Text>
        ) : null}
        {days.map((d) => (
          <Day key={d.day} week={week} day={d} />
        ))}
      </ScrollView>
    </View>
  );
}

function Day({ week, day }: { week: number; day: Week['days'][number] }) {
  const { tokens, color, font } = useLook();
  const plan = useDayPlan(week, day.day);
  const log = useDayLog(week, day.day);
  const shown = plan.isSuccess && log.isSuccess ? historyDay(plan.data ?? null, log.data?.log ?? null) : null;
  const title = `Day ${day.day} · ${plan.data?.label || day.label}`;

  return (
    <View style={{ marginTop: 20, gap: 6 }}>
      <Text
        accessibilityRole="header"
        style={{
          ...font('text', 700, tokens.headW),
          fontSize: 18,
          paddingBottom: 6,
          color: color('ink'),
          borderBottomWidth: tokens.headRule,
          borderColor: color('ink'),
        }}>
        {title}
      </Text>
      {!shown && (plan.isError || log.isError) ? (
        <View style={{ minHeight: 48 }} className="justify-center">
          <Text style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>Can’t reach the server for this day.</Text>
        </View>
      ) : null}
      {shown?.kind === 'empty' ? (
        <View style={{ minHeight: 48 }} className="justify-center">
          <Text style={{ ...font('text', 400), fontSize: 15, color: color('inkMuted') }}>{shown.text}</Text>
        </View>
      ) : null}
      {shown?.kind === 'rows'
        ? shown.rows.map((r, i) => (
            <View
              key={i}
              accessible
              accessibilityLabel={`${r.name}: ${r.done}. ${r.plan}${r.note ? `. Note: ${r.note}` : ''}`}
              style={{ paddingVertical: 8, gap: 2, ...sepLineStyle(tokens, color('rule')) }}>
              <View style={{ gap: 12 }} className="flex-row items-baseline justify-between">
                <Text style={{ ...font('text', 600), fontSize: 16, color: color('ink') }} className="flex-shrink">
                  {r.name}
                </Text>
                <Text
                  style={{ ...font('num', 600), maxWidth: '62%', fontSize: 15, textAlign: 'right', color: color(TONE[r.tone]) }}>
                  {r.done}
                </Text>
              </View>
              <Text style={{ ...font('num', 400), fontSize: 13, color: color(TONE[r.tone]) }}>{r.plan}</Text>
              {r.note ? (
                <Text style={{ ...font('text', 400), fontSize: 14, lineHeight: 20, color: color('inkMuted') }}>“{r.note}”</Text>
              ) : null}
            </View>
          ))
        : null}
    </View>
  );
}
