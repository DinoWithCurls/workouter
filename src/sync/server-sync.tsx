import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef } from 'react';
import { AppState } from 'react-native';

import { DayLogData, keys, useClient, useSaveDayLog, useWeeks } from '@/api/query';
import { DayLog, DayPlan, Weeks } from '@/api/schema';
import { useStore, useStoreActions } from '@/store/store';
import { draftFromLog, toDayLog, toPlan } from './adapt';

/** How long after the last tap a day is sent. Leaving the app sends it at once. */
const SEND_AFTER_MS = 1500;

/** The newest week with a planned day. */
export const newestPlanned = (weeks: Weeks | undefined) =>
  weeks?.weeks.filter((w) => w.planDays > 0).at(-1)?.week;

/**
 * The newest planned week from the server, its day plans and day logs. Every
 * caller shares the same cached queries.
 */
function useServerWeek() {
  const client = useClient();
  const weeks = useWeeks();
  const week = newestPlanned(weeks.data);

  const summary = useQuery({
    queryKey: keys.week(week ?? 0),
    queryFn: () => client.week(week!),
    enabled: week != null,
  });
  const days = summary.data?.days.filter((d) => d.plan === 'ready').map((d) => d.day) ?? [];

  const plans = useQueries({
    queries: days.map((day) => ({
      queryKey: keys.dayPlan(week!, day),
      queryFn: () => client.dayPlan(week!, day),
    })),
  });
  const logs = useQueries({
    queries: days.map((day) => ({
      queryKey: keys.dayLog(week!, day),
      queryFn: () => client.dayLog(week!, day),
    })),
  });

  const all = [weeks, summary, ...plans, ...logs];
  const status: 'loading' | 'error' | 'empty' | 'ready' = weeks.isError
    ? 'error'
    : weeks.isPending
      ? 'loading'
      : week == null
        ? 'empty'
        : all.some((q) => q.isError)
          ? 'error'
          : all.some((q) => q.isPending)
            ? 'loading'
            : 'ready';

  return { week, summary: summary.data, days, plans: plans.map((q) => q.data), logs: logs.map((q) => q.data), status };
}

/** What the server has for this phone right now, for the screens' empty states. */
export function useServerStatus() {
  const qc = useQueryClient();
  const { status } = useServerWeek();
  const retry = () => qc.refetchQueries({ predicate: (q) => q.state.status === 'error' });
  return { status, retry };
}

/**
 * Keeps the store and the server in step. The newest planned week is brought in
 * as the current plan (a replan carries the log across, as an import does), and
 * days the server has logged fill exercises this phone has not. Every day logged
 * here is sent back.
 */
export function ServerSync() {
  const { week, summary, days, plans, logs, status } = useServerWeek();
  const { plan } = useStore();
  const { importPlan, fillDraft } = useStoreActions();

  const ready = status === 'ready' && summary != null;
  const dayPlans = ready ? plans.filter((p): p is DayPlan => p != null) : [];
  const next = ready ? JSON.stringify(toPlan(summary, dayPlans)) : null;
  const current = plan ? JSON.stringify(plan) : null;

  // Guards the import in flight: the store's plan changes only once it lands.
  const importing = useRef<string | null>(null);
  useEffect(() => {
    if (next == null || next === current || next === importing.current) return;
    importing.current = next;
    importPlan(JSON.parse(next));
  }, [next, current, importPlan]);

  const synced = next != null && next === current;
  useEffect(() => {
    if (!synced || week == null) return;
    dayPlans.forEach((p, i) => {
      const log = logs[i]?.log;
      if (log) fillDraft(week, draftFromLog(p, log));
    });
    // `dayPlans` and `logs` are rebuilt every render; `next` and the logs' tags say when they changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [synced, week, fillDraft, next, logs.map((l) => l?.etag).join()]);

  if (!synced || week == null) return null;
  return days.map((day) => <DaySync key={`${week}:${day}`} week={week} day={day} />);
}

/** Sends one day whenever it is edited here: after a pause, or when the app is left. */
function DaySync({ week, day }: { week: number; day: number }) {
  const qc = useQueryClient();
  const { draft, edits } = useStore();
  const save = useSaveDayLog(week, day);
  const count = edits[`${week}:${day}`] ?? 0;
  const pending = useRef(false);

  const send = useEffectEvent(() => {
    if (!pending.current || !draft) return;
    pending.current = false;
    const dayPlan = qc.getQueryData<DayPlan | null>(keys.dayPlan(week, day));
    if (!dayPlan) return;
    const server: DayLog | null = qc.getQueryData<DayLogData>(keys.dayLog(week, day))?.log ?? null;
    const log = toDayLog(dayPlan, draft, server);
    if (log.entries.length === 0 && !server) return;
    save.mutate({ week, day, log });
  });

  useEffect(() => {
    if (count === 0) return;
    pending.current = true;
    const t = setTimeout(send, SEND_AFTER_MS);
    return () => clearTimeout(t);
  }, [count]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') send();
    });
    return () => {
      sub.remove();
      send();
    };
  }, []);

  return null;
}
