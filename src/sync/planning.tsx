import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { ApiError } from '@/api/client';
import { jobGone, queryKeys, useJob, usePlanDays } from '@/api/query';
import { isRefused, REFUSED_LINE } from '@/api/refused';
import type { JobStatus, Phase } from '@/api/schema';
import { Dialog } from '@/components/ui/dialog';
import { dayTint } from '@/store/logging';
import {
  dayNames,
  entryKey,
  jobLabel,
  jobOutcomeOf,
  parseEntries,
  type PlanningEntries,
  type PlanningEntry,
  type JobOutcome,
} from '@/store/planning';
import { useStore } from '@/store/store';
import { retrySends, useServerDays } from './server-sync';

/**
 * The days being planned, kept on the phone, and the polling of their jobs. The
 * planner takes minutes, so what the phone knows of it (which job, since when, whether
 * the result was looked over) outlives the screen and the app: it is read back on
 * launch and the running jobs are polled again. Polling lives here, at the root, and
 * not on the Planning screen, so a job finishes in front of whatever the user is looking at.
 */

const STORAGE_KEY = 'workouter:planning';

/** A job that ended well while the app was open: the cue for the in-app banner. */
export type Arrival = { week: number; day: number };

/** What starting a day came to: the server has it, it was already starting, or it said no. */
type Started = { status: 'started' } | { status: 'busy' } | { status: 'refused'; text: string };

type Planning = {
  entries: PlanningEntries;
  /** Starts the planner on a day; `phase` is the kind of week, asked only when starting one. Day logs still waiting to be sent go first. */
  start: (week: number, day: number, phase?: Phase) => Promise<Started>;
  /** The day's result has been looked over: its line goes. */
  lookedOver: (week: number, day: number) => void;
  /** Calls back whenever a job the user was waiting on ends well. Returns the way to stop listening. */
  onArrival: (listener: (arrival: Arrival) => void) => () => void;
};

const Ctx = createContext<Planning | null>(null);

const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const refusalText = (e: unknown) =>
  isRefused(e)
    ? `${REFUSED_LINE} Nothing was started.`
    : e instanceof ApiError && e.status !== 0
    ? e.message
    : "Couldn't reach the server. Check the connection and try again.";

export function PlanningProvider({ children }: { children: React.ReactNode }) {
  const plan = usePlanDays();
  const [ready, setReady] = useState(false);
  const [entries, setEntries] = useState<PlanningEntries>({});
  // Read by the actions, which must see a change the moment it is made, not at the next render.
  const latest = useRef<PlanningEntries>({});
  const sending = useRef(new Set<string>());
  const listeners = useRef(new Set<(arrival: Arrival) => void>());

  const change = useCallback((fn: (e: PlanningEntries) => PlanningEntries) => {
    latest.current = fn(latest.current);
    setEntries(latest.current);
  }, []);

  const { mutateAsync } = plan;
  /** Asks the server for the job; the key makes asking again the same job. */
  const ask = useCallback(
    async (week: number, day: number, entry: PlanningEntry, before?: PlanningEntry): Promise<Started> => {
      const k = entryKey(week, day);
      sending.current.add(k);
      try {
        const job = await mutateAsync({ week, days: [day], idempotencyKey: entry.key, phase: entry.phase });
        change((e) => (e[k]?.key === entry.key ? { ...e, [k]: { ...e[k], job: job.id } } : e));
        return { status: 'started' };
      } catch (e) {
        // Refused: the day goes back to what it was.
        change((all) => {
          if (all[k]?.key !== entry.key) return all;
          const { [k]: _, ...rest } = all;
          return before ? { ...rest, [k]: before } : rest;
        });
        return { status: 'refused', text: refusalText(e) };
      } finally {
        sending.current.delete(k);
      }
    },
    [mutateAsync, change],
  );

  const start = useCallback(
    async (week: number, day: number, phase?: Phase): Promise<Started> => {
      const k = entryKey(week, day);
      if (sending.current.has(k)) return { status: 'busy' };
      sending.current.add(k);
      retrySends();
      const entry: PlanningEntry = { key: newKey(), startedAt: Date.now(), looked: false, ...(phase ? { phase } : {}) };
      const before = latest.current[k];
      change((e) => ({ ...e, [k]: entry }));
      return ask(week, day, entry, before);
    },
    [ask, change],
  );

  const lookedOver = useCallback(
    (week: number, day: number) => {
      const k = entryKey(week, day);
      change((e) => (e[k] ? { ...e, [k]: { ...e[k], looked: true } } : e));
    },
    [change],
  );

  const onArrival = useCallback((listener: (arrival: Arrival) => void) => {
    listeners.current.add(listener);
    return () => void listeners.current.delete(listener);
  }, []);
  const arrive = useCallback((week: number, day: number) => listeners.current.forEach((l) => l({ week, day })), []);

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
      let read: PlanningEntries = {};
      try {
        read = parseEntries(stored ? JSON.parse(stored) : null);
      } catch {
        // An unreadable copy is no copy: the days just aren't remembered.
      }
      change((e) => ({ ...read, ...e }));
      setReady(true);
      // A request cut short by the app closing is asked again; its key returns the job it started.
      for (const [k, entry] of Object.entries(read)) {
        const [week, day] = k.split(':').map(Number);
        if (!entry.job && !sending.current.has(k)) void ask(week, day, entry);
      }
    })();
  }, [change, ask]);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries)).catch(() => {});
  }, [ready, entries]);

  const value = useMemo<Planning>(
    () => ({ entries, start, lookedOver, onArrival }),
    [entries, start, lookedOver, onArrival],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {Object.entries(entries).map(([k, entry]) =>
        entry.job && !entry.looked ? <Watch key={`${k}:${entry.job}`} id={k} entry={entry} onReady={arrive} /> : null,
      )}
    </Ctx.Provider>
  );
}

/**
 * Polls one day's job for as long as it runs, and tells the week when it ends. Reading
 * a result that was already there (after a restart) is not an arrival; seeing a job
 * run and then end well is.
 */
function Watch({ id, entry, onReady }: { id: string; entry: PlanningEntry; onReady: (week: number, day: number) => void }) {
  const qc = useQueryClient();
  const [week, day] = id.split(':').map(Number);
  const job = useJob(entry.job!, entry.startedAt);
  const gone = jobGone(job.error);
  const kind = jobOutcomeOf(job.data, day, gone).kind;
  const known = job.data != null || gone;
  const was = useRef<JobOutcome['kind']>(undefined);

  useEffect(() => {
    if (!known) return;
    const before = was.current;
    was.current = kind;
    if (kind === 'running' || before === kind) return;
    // The planned day, or the new week, shows up in the lists.
    qc.invalidateQueries({ queryKey: queryKeys.weeks });
    qc.invalidateQueries({ queryKey: queryKeys.week(week) });
    if (kind === 'ready' && before === 'running') onReady(week, day);
  }, [known, kind, qc, week, day, onReady]);

  return null;
}

export function usePlanning(): Planning {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePlanning must be used inside <PlanningProvider>');
  return ctx;
}

/** A day's job, read from the cache the watcher fills. No entry: nothing has been asked of the planner. */
export function useJobOutcome(week: number, day: number): { entry: PlanningEntry | undefined; status: JobStatus | undefined; outcome: JobOutcome } {
  const { entries } = usePlanning();
  const entry = entries[entryKey(week, day)];
  const job = useJob(entry?.job ?? null, entry?.startedAt ?? 0);
  return { entry, status: job.data, outcome: jobOutcomeOf(job.data, day, jobGone(job.error)) };
}

/**
 * What the screens call a day and how to colour it: from the plan on the phone, else
 * the server's list of the week, else what the job wrote.
 */
export function useDayInfo(week: number, day: number, status?: JobStatus) {
  const { plan } = useStore();
  const server = useServerDays(week);
  const planned = plan?.week === week ? plan.days.find((d) => d.dayNumber === day) : undefined;
  const listed = server?.find((d) => d.day === day);
  const label = planned?.label ?? (listed && listed.type !== 'rest' ? listed.label : undefined) ?? jobLabel(status, day);
  const tint = planned ? dayTint(planned) : listed ? dayTint(listed) : label ? dayTint({ label }) : 'neutral';
  return { label, tint, serverDay: listed, planned, ...dayNames(week, day, plan?.week ?? week, label) };
}

/**
 * Starts a day from a screen: shows the server's refusal in a dialog, and says whether
 * the planner is now on it. `dialog` goes anywhere in the screen's tree.
 */
export function useStartPlanning() {
  const { start } = usePlanning();
  const [refusal, setRefusal] = useState<string | null>(null);
  const run = useCallback(
    async (week: number, day: number, phase?: Phase) => {
      const result = await start(week, day, phase);
      if (result.status === 'refused') setRefusal(result.text);
      return result.status === 'started';
    },
    [start],
  );
  const dialog = (
    <Dialog
      visible={refusal != null}
      title="Planning didn't start"
      supportingText={refusal ?? ''}
      actions={[{ label: 'OK', onPress: () => setRefusal(null) }]}
      onDismiss={() => setRefusal(null)}
    />
  );
  return { run, dialog };
}
