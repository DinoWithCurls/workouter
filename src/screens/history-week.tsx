import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDayLog, useDayPlan, useWeek, useWeeks } from '@/api/query';
import { isRefused, REFUSED_LINE } from '@/api/refused';
import type { Week } from '@/api/schema';
import { PageHeader } from '@/components/ui/page-header';
import { ThemedText } from '@/components/ui/themed-text';
import { historyDay, weekKind, weekLine, type Tone } from '@/store/history';
import { dividerStyle, type Paint } from '@/theme/looks';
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
  const { tokens } = useLook();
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
        <ThemedText accessibilityRole="header" weight={tokens.titleWeight} size={28} tone="ink" style={{ lineHeight: 32 }}>
          Week {week}
          {kind ? ` · ${kind}` : ''}
        </ThemedText>
        {row ? (
          <ThemedText num size={15} tone="inkMuted" style={{ marginTop: 4 }}>{weekLine(row)}</ThemedText>
        ) : null}
        {view.isError && !view.data ? (
          <ThemedText size={15} tone="inkMuted" style={{ marginTop: 20, lineHeight: 22 }}>
            {isRefused(view.error) ? REFUSED_LINE : `Can’t reach the server, and this phone hasn’t read Week ${week} yet.`}
          </ThemedText>
        ) : null}
        {days.map((d) => (
          <Day key={d.day} week={week} day={d} />
        ))}
      </ScrollView>
    </View>
  );
}

function Day({ week, day }: { week: number; day: Week['days'][number] }) {
  const { tokens, color } = useLook();
  const plan = useDayPlan(week, day.day);
  const log = useDayLog(week, day.day);
  const shown = plan.isSuccess && log.isSuccess ? historyDay(plan.data ?? null, log.data?.log ?? null) : null;
  const title = `Day ${day.day} · ${plan.data?.label || day.label}`;

  return (
    <View style={{ marginTop: 20, gap: 6 }}>
      <ThemedText
        accessibilityRole="header"
        weight={700}
        size={18}
        tone="ink"
        style={{ paddingBottom: 6, borderBottomWidth: tokens.titleRule, borderColor: color('ink') }}>
        {title}
      </ThemedText>
      {!shown && (plan.isError || log.isError) ? (
        <View style={{ minHeight: 48 }} className="justify-center">
          <ThemedText size={15} tone="inkMuted">
            {isRefused(plan.error) || isRefused(log.error) ? REFUSED_LINE : 'Can’t reach the server for this day.'}
          </ThemedText>
        </View>
      ) : null}
      {shown?.kind === 'empty' ? (
        <View style={{ minHeight: 48 }} className="justify-center">
          <ThemedText size={15} tone="inkMuted">{shown.text}</ThemedText>
        </View>
      ) : null}
      {shown?.kind === 'rows'
        ? shown.rows.map((r, i) => (
            <View
              key={i}
              accessible
              accessibilityLabel={`${r.name}: ${r.done}. ${r.plan}${r.note ? `. Note: ${r.note}` : ''}`}
              style={{ paddingVertical: 8, gap: 2, ...dividerStyle(tokens, color('rule')) }}>
              <View style={{ gap: 12 }} className="flex-row items-baseline justify-between">
                <ThemedText weight={600} size={16} tone="ink" className="flex-shrink">
                  {r.name}
                </ThemedText>
                <ThemedText num weight={600} size={15} tone={TONE[r.tone]} style={{ maxWidth: '62%', textAlign: 'right' }}>
                  {r.done}
                </ThemedText>
              </View>
              <ThemedText num size={13} tone={TONE[r.tone]}>{r.plan}</ThemedText>
              {r.note ? (
                <ThemedText size={14} tone="inkMuted" style={{ lineHeight: 20 }}>“{r.note}”</ThemedText>
              ) : null}
            </View>
          ))
        : null}
    </View>
  );
}
