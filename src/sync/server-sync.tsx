import { useMutationState, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';

import { ApiError } from '@/api/client';
import { DayLogData, dayScope, queryKeys, useClient, useSaveDayLog, useWeeks } from '@/api/query';
import { isRefused } from '@/api/refused';
import { DayLog, DayPlan, Weeks } from '@/api/schema';
import { hasAnyData, type WeekDraft } from '@/store/log';
import { useStore, useStoreActions } from '@/store/store';
import type { ServerDay } from '@/store/week';
import { draftFromLog, toDayLog, toPlan } from './adapt';

/** How long after the last tap a day is sent. Leaving the app sends it at once. */
const SEND_AFTER_MS = 1500;
/** How long after a failed send it is tried again, beyond the mutation's own retries. */
const RETRY_AFTER_MS = 30_000;

/** The longest Complete locks a day's screen, whatever the send does. */
const LOCK_MAX_MS = 20_000;

/** Sent by `retrySends`; every day still unsent that may be sent is tried again at once. */
const RETRY_NOW = 'workouter:retrySends';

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
    queryKey: queryKeys.week(week ?? 0),
    queryFn: () => client.week(week!),
    enabled: week != null,
  });
  const days = summary.data?.days.filter((d) => d.plan === 'ready').map((d) => d.day) ?? [];

  const plans = useQueries({
    queries: days.map((day) => ({
      queryKey: queryKeys.dayPlan(week!, day),
      queryFn: () => client.dayPlan(week!, day),
    })),
  });
  const logs = useQueries({
    queries: days.map((day) => ({
      queryKey: queryKeys.dayLog(week!, day),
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

/**
 * Every day of `week` as the server lists it, planned or not, when that week is the
 * one the server sent this phone. Undefined until it is read, and while it can't be.
 */
export function useServerDays(week: number): ServerDay[] | undefined {
  const client = useClient();
  const current = useIsServerWeek(week);
  const summary = useQuery({ queryKey: queryKeys.week(week), queryFn: () => client.week(week), enabled: current });
  return current ? summary.data?.days : undefined;
}

/** Whether `week` is the one the server sent this phone, the only one ever sent back. */
export const useIsServerWeek = (week: number) => newestPlanned(useWeeks().data) === week;

/**
 * A day is completed once it is in the store's `completed` list: by the lifter here, or
 * when the server's log for it was read into a phone with nothing of the day. A log on
 * the server does not complete it, so Send now leaves a day in progress. Only a
 * completed day is sent as it is edited.
 */
export function useDayCompleted(week: number, day: number) {
  const { completed } = useStore();
  return completed.includes(`${week}:${day}`);
}

/**
 * The days of `week` edited here and not yet confirmed: those completed, which send on
 * their own, and those still in progress, which wait for Complete or Send now.
 */
export function useWaitingDays(week: number | undefined) {
  const { unsent, completed } = useStore();
  const days = Object.keys(unsent)
    .map((k) => k.split(':').map(Number))
    .filter(([w]) => w === week)
    .map(([, d]) => d)
    .sort((a, b) => a - b);
  const done = days.filter((d) => completed.includes(`${week}:${d}`));
  return { completed: done, inProgress: days.filter((d) => !done.includes(d)) };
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
 * days the server has logged fill exercises this phone has not; a day this phone had
 * no data for counts as completed. Every day logged here is sent back.
 */
export function ServerSync() {
  const { week, summary, days, plans, logs, status } = useServerWeek();
  const { plan, draft } = useStore();
  const { importPlan, fillDraft, markCompleted } = useStoreActions();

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
      if (!log) return;
      if (!hasDayData(draft, p.day)) markCompleted(week, p.day);
      fillDraft(week, p.day, draftFromLog(p, log));
    });
    // `dayPlans` and `logs` are rebuilt every render; `next` and the logs' tags say when they changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [synced, week, fillDraft, markCompleted, next, logs.map((l) => l?.etag).join()]);

  if (!synced || week == null) return null;
  return days.map((day) => <DaySync key={`${week}:${day}`} week={week} day={day} />);
}

/** Whether the draft has anything of a day: a planned exercise or an off-plan one. */
const hasDayData = (draft: WeekDraft | null, day: number) =>
  Object.entries(draft?.exercises ?? {}).some(([k, d]) => k.startsWith(`${day}:`) && hasAnyData(d));

/**
 * Sends one completed day while it is unsent: at once when it is completed, after a
 * pause once it is edited, at once when the app is left, and again until the server
 * has it. A send that fails (no network, or the server down) is tried again after a
 * while, whenever the app comes back, and on the next launch. A day still in progress
 * is sent only by Send now.
 */
function DaySync({ week, day }: { week: number; day: number }) {
  const qc = useQueryClient();
  const { draft, unsent } = useStore();
  const { markSent } = useStoreActions();
  const save = useSaveDayLog(week, day);
  const key = `${week}:${day}`;
  const count = unsent[key] ?? 0;
  const done = useDayCompleted(week, day);

  // Moves to try again: when a send ends, and when the app comes back.
  const [attempt, setAttempt] = useState(0);
  const inFlight = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);

  const send = useEffectEvent((inProgress = false) => {
    if (count === 0 || !draft || inFlight.current || !(done || inProgress)) return;
    const dayPlan = qc.getQueryData<DayPlan | null>(queryKeys.dayPlan(week, day));
    if (!dayPlan) return;
    const server: DayLog | null = qc.getQueryData<DayLogData>(queryKeys.dayLog(week, day))?.log ?? null;
    const log = toDayLog(dayPlan, draft, server);
    if (log.entries.length === 0 && !server) {
      markSent(key, count);
      return;
    }
    inFlight.current = true;
    save.mutate(
      { week, day, log },
      {
        onSuccess: () => {
          markSent(key, count);
          setAttempt((a) => a + 1);
        },
        onError: () => {
          retry.current = setTimeout(() => setAttempt((a) => a + 1), RETRY_AFTER_MS);
        },
        onSettled: () => {
          inFlight.current = false;
        },
      },
    );
  });

  // Completing a day sends it at once; later edits wait out the pause.
  const wasDone = useRef(done);
  useEffect(() => {
    if (count === 0) return;
    const t = setTimeout(send, done && !wasDone.current ? 0 : SEND_AFTER_MS);
    return () => clearTimeout(t);
  }, [count, attempt, done]);
  useEffect(() => {
    wasDone.current = done;
  }, [done]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(RETRY_NOW, (inProgress: boolean) => {
      clearTimeout(retry.current);
      send(inProgress);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setAttempt((a) => a + 1);
      else send();
    });
    return () => {
      sub.remove();
      clearTimeout(retry.current);
      send();
    };
  }, []);

  return null;
}

/**
 * Try every unsent completed day again now, rather than when the next retry comes
 * round; with `inProgress`, the days not completed too (Settings' Send now).
 */
export const retrySends = (inProgress = false) => DeviceEventEmitter.emit(RETRY_NOW, inProgress);

/** What a send ended in, as the mutation cache keeps it. */
type Send = { status: 'idle' | 'pending' | 'success' | 'error'; error: unknown; paused: boolean };

/**
 * Why a day is still unsent, once its latest send has given up: `offline` when
 * nothing answered, or the send is waiting for signal; `failed` when the server did
 * and refused the send; `refused` when it did not know the phone. Null while it sends, once it is sent, and before its first send.
 * `sends` is oldest first; one in flight doesn't hide why the one before it ended.
 */
export function sendFailure(unsent: boolean, sends: Send[]): 'offline' | 'failed' | 'refused' | null {
  const last = sends.filter((m) => m.status === 'success' || m.status === 'error' || m.paused).at(-1);
  if (!unsent || last == null) return null;
  if (last.paused) return 'offline';
  if (last.status !== 'error') return null;
  if (isRefused(last.error)) return 'refused';
  return last.error instanceof ApiError && last.error.status === 0 ? 'offline' : 'failed';
}

/** `sendFailure` for one day, from the store and the mutation cache. */
export function useSendFailure(week: number, day: number) {
  const { unsent } = useStore();
  const sends = useMutationState({
    filters: { mutationKey: ['dayLog'], predicate: (m) => m.options.scope?.id === dayScope(week, day) },
    select: (m): Send => ({ status: m.state.status, error: m.state.error, paused: m.state.isPaused }),
  });
  return sendFailure(!!unsent[`${week}:${day}`], sends);
}

/**
 * The lock over a day while Complete sends it: from `start` until the day is confirmed
 * sent, or its send has given up or is waiting for signal (the sync line says which),
 * and never past `LOCK_MAX_MS`. Nothing sends while the server can't be read, so a day
 * isn't locked then. `sending` is whether a send is still under way, locked or not:
 * retries can outlast the lock, and the sync line says so meanwhile.
 */
export function useSendLock(week: number, day: number) {
  const { unsent } = useStore();
  const failure = useSendFailure(week, day);
  const sent = useIsServerWeek(week);
  const [started, setStarted] = useState(false);
  const sending = sent && !!unsent[`${week}:${day}`] && failure == null;
  if (started && !sending) setStarted(false);
  useEffect(() => {
    if (!started) return;
    const t = setTimeout(() => setStarted(false), LOCK_MAX_MS);
    return () => clearTimeout(t);
  }, [started]);
  return { locked: started && sending, sending, start: () => setStarted(sent) };
}
