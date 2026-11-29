import { useNavigation, type StaticScreenProps } from '@react-navigation/native';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDayLog, useDayPlan, useWeek, useWeeks } from '@/api/query';
import { isRefused, REFUSED_LINE } from '@/api/refused';
import type { Week } from '@/api/schema';
import { PageHeader } from '@/components/ui/page-header';
import { Txt } from '@/components/ui/themed-text';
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
        <Txt accessibilityRole="header" weight={tokens.titleFw} size={28} tone="ink" style={{ lineHeight: 32 }}>
          Week {week}
          {kind ? ` · ${kind}` : ''}
        </Txt>
        {row ? (
          <Txt num size={15} tone="inkMuted" style={{ marginTop: 4 }}>{weekLine(row)}</Txt>
        ) : null}
        {view.isError && !view.data ? (
          <Txt size={15} tone="inkMuted" style={{ marginTop: 20, lineHeight: 22 }}>
            {isRefused(view.error) ? REFUSED_LINE : `Can’t reach the server, and this phone hasn’t read Week ${week} yet.`}
          </Txt>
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
      <Txt
        accessibilityRole="header"
        weight={700}
        size={18}
        tone="ink"
        style={{ paddingBottom: 6, borderBottomWidth: tokens.headRule, borderColor: color('ink') }}>
        {title}
      </Txt>
      {!shown && (plan.isError || log.isError) ? (
        <View style={{ minHeight: 48 }} className="justify-center">
          <Txt size={15} tone="inkMuted">
            {isRefused(plan.error) || isRefused(log.error) ? REFUSED_LINE : 'Can’t reach the server for this day.'}
          </Txt>
        </View>
      ) : null}
      {shown?.kind === 'empty' ? (
        <View style={{ minHeight: 48 }} className="justify-center">
          <Txt size={15} tone="inkMuted">{shown.text}</Txt>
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
                <Txt weight={600} size={16} tone="ink" className="flex-shrink">
                  {r.name}
                </Txt>
                <Txt num weight={600} size={15} tone={TONE[r.tone]} style={{ maxWidth: '62%', textAlign: 'right' }}>
                  {r.done}
                </Txt>
              </View>
              <Txt num size={13} tone={TONE[r.tone]}>{r.plan}</Txt>
              {r.note ? (
                <Txt size={14} tone="inkMuted" style={{ lineHeight: 20 }}>“{r.note}”</Txt>
              ) : null}
            </View>
          ))
        : null}
    </View>
  );
}
