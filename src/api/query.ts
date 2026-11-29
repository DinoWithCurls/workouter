import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createContext, useContext } from 'react';

import type { Plan } from '@/schema';
import { mergeDay } from '@/sync/merge';
import { ApiError, Client, PutDayLogResult } from './client';
import { DayLog, Job, JobStatus, PlanCheck, Phase, Profile } from './schema';

/**
 * Every read and write the app makes to the API goes through React Query. Reads
 * are cached and persisted, so a week opened once is there with no network.
 * Writes are mutations with defaults registered by key: a mutation made offline
 * is persisted paused, and after a restart it resumes with the function
 * registered here, since a function can't be saved to disk.
 */

export const queryKeys = {
  weeks: ['weeks'] as const,
  week: (week: number) => ['week', week] as const,
  dayPlan: (week: number, day: number) => ['dayPlan', week, day] as const,
  dayLog: (week: number, day: number) => ['dayLog', week, day] as const,
  movements: (week: number, day: number) => ['movements', week, day] as const,
  job: (id: string) => ['job', id] as const,
  profile: ['profile'] as const,
  profileView: ['profileView'] as const,
  library: ['library'] as const,
};

export type DayLogData = { log: DayLog; etag: string } | null;
export type SaveDayLog = { week: number; day: number; log: DayLog };
export type PlanDays = { week: number; days: number[]; idempotencyKey: string; phase?: Phase };

/** Worth trying again as it is: no response, the server down, or asked to wait. */
export const isTransient = (e: unknown) =>
  !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || e.status === 429;

/**
 * Sends one day's log. The ETag is read from the cache when the send runs, not
 * when it was queued, so a send queued behind another uses the tag the first
 * one got back. If the server's copy changed meanwhile (412, or 428 because it
 * has a day this phone never read), its copy is merged in and sent once more:
 * nothing logged on either side is lost.
 */
export async function sendDayLog(client: Client, qc: QueryClient, { week, day, log }: SaveDayLog) {
  const etag = qc.getQueryData<DayLogData>(queryKeys.dayLog(week, day))?.etag;
  let sent = log;
  let res: PutDayLogResult;
  try {
    res = await client.putDayLog(week, day, log, etag);
  } catch (e) {
    if (!(e instanceof ApiError) || (e.code !== 'stale' && e.code !== 'if_match_required')) throw e;
    const server = await client.dayLog(week, day);
    sent = mergeDay(log, server?.log ?? null);
    res = await client.putDayLog(week, day, sent, server?.etag);
  }
  const data: DayLogData = { log: sent, etag: res.etag };
  qc.setQueryData(queryKeys.dayLog(week, day), data);
  qc.invalidateQueries({ queryKey: queryKeys.week(week) });
  qc.invalidateQueries({ queryKey: queryKeys.weeks });
  return res.stored;
}

/**
 * How often to read a planning job while it runs: every 2 s for the first 20 s,
 * then every 5 s, and not at all once it ends. Polled, not streamed, so there is
 * no long-lived connection to keep alive on a phone or through a load balancer.
 */
export function jobPollInterval(status: JobStatus | undefined, since: number, now = Date.now()): number | false {
  if (status && status.job.status !== 'queued' && status.job.status !== 'running') return false;
  return now - since < 20_000 ? 2_000 : 5_000;
}

export function makeQueryClient(client: Client): QueryClient {
  const qc: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // A read stays fresh for 30 s; after that it is read again on focus.
        staleTime: 30_000,
        gcTime: 7 * 24 * 60 * 60 * 1000,
        retry: (n, e) => isTransient(e) && n < 3,
      },
    },
  });
  qc.setMutationDefaults(['dayLog'], {
    mutationFn: (v: SaveDayLog) => sendDayLog(client, qc, v),
    retry: (n, e) => isTransient(e) && n < 5,
  });
  qc.setMutationDefaults(['planDays'], {
    // The key travels in the variables, so a retried or resumed request reuses it.
    mutationFn: (v: PlanDays) => client.planDays(v.week, v.days, v.idempotencyKey, v.phase),
    // A 429 is a refusal with its own words (rate limit, budget): shown, not waited out.
    retry: (n, e) => isTransient(e) && !(e instanceof ApiError && e.status === 429) && n < 3,
  });
  return qc;
}

const ClientContext = createContext<Client | null>(null);
export const ClientProvider = ClientContext.Provider;

export function useClient(): Client {
  const c = useContext(ClientContext);
  if (!c) throw new Error('useClient must be used inside <ApiProvider>');
  return c;
}

export function useWeeks() {
  const client = useClient();
  return useQuery({ queryKey: queryKeys.weeks, queryFn: () => client.weeks() });
}

export function useWeek(week: number) {
  const client = useClient();
  return useQuery({ queryKey: queryKeys.week(week), queryFn: () => client.week(week) });
}

export function useDayPlan(week: number, day: number) {
  const client = useClient();
  return useQuery({ queryKey: queryKeys.dayPlan(week, day), queryFn: () => client.dayPlan(week, day) });
}

export function useDayLog(week: number, day: number) {
  const client = useClient();
  return useQuery<DayLogData>({ queryKey: queryKeys.dayLog(week, day), queryFn: () => client.dayLog(week, day) });
}

export function useMovements(week: number, day: number, enabled = true) {
  const client = useClient();
  return useQuery({ queryKey: queryKeys.movements(week, day), queryFn: () => client.movements(week, day), enabled });
}

export function useProfile() {
  const client = useClient();
  return useQuery({ queryKey: queryKeys.profile, queryFn: () => client.profile() });
}

export function useProfileView() {
  const client = useClient();
  return useQuery({ queryKey: queryKeys.profileView, queryFn: () => client.profileView() });
}

/**
 * Read once per start, not on focus or reconnect: a changed library redraws the whole
 * app, so it lands as the app opens, never in the middle of a set. A library restored
 * from the phone is always older than the default staleness, so the start reads it.
 */
export function useLibrary() {
  const client = useClient();
  return useQuery({
    queryKey: queryKeys.library,
    queryFn: () => client.library(),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** The server has no profile yet: it answers 404 `no_profile`, and the first PUT creates it. */
export const noProfile = (e: unknown) => e instanceof ApiError && e.status === 404 && e.code === 'no_profile';

/** The profile is now `next`: the cache holds it, and what is drawn from it is read again. */
async function profileSaved(qc: QueryClient, next: Profile) {
  qc.setQueryData(queryKeys.profile, next);
  await Promise.all([
    qc.invalidateQueries({ queryKey: queryKeys.profile }),
    qc.invalidateQueries({ queryKey: queryKeys.profileView }),
  ]);
}

/** A change to the profile: the stored document in, the document to keep out. */
export type ProfileEdit = (doc: Profile) => Profile;

/**
 * Changes the profile. The stored document is read fresh and the edit applied to it,
 * so a field nothing here touches goes back as the server has it. Saving needs the
 * server: with no connection it fails at once rather than waiting to be sent.
 */
export function useSaveProfile() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation<Profile, Error, ProfileEdit>({
    networkMode: 'always',
    mutationFn: async (edit) => {
      const next = edit(await client.profile());
      await client.putProfile(next);
      return next;
    },
    onSuccess: (next) => profileSaved(qc, next),
  });
}

/**
 * Saves First run's answers: `useSaveProfile`, except that the server may have no
 * profile yet, in which case the merge gets `null` and its result creates it.
 */
export function useSaveSetup() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation<Profile, Error, (stored: Profile | null) => Profile>({
    networkMode: 'always',
    mutationFn: async (merge) => {
      const stored = await client.profile().catch((e) => {
        if (noProfile(e)) return null;
        throw e;
      });
      const next = merge(stored);
      await client.putProfile(next);
      return next;
    },
    onSuccess: (next) => profileSaved(qc, next),
  });
}

/** What the server's checks say about a pasted plan. Needs the server: offline it fails at once. */
export function useCheckPlan() {
  const client = useClient();
  return useMutation<PlanCheck, Error, Plan>({
    networkMode: 'always',
    mutationFn: (plan) => client.checkPlan(plan.week, plan),
  });
}

/**
 * Stores a pasted plan on the server, then has everything read from that week read
 * again, so the phone takes the stored version (which has the server's slot ids).
 * Resolves once that is done.
 */
export function usePutPlan() {
  const client = useClient();
  const qc = useQueryClient();
  return useMutation<PlanCheck, Error, Plan>({
    networkMode: 'always',
    mutationFn: (plan) => client.putPlan(plan.week, plan),
    onSuccess: async (_, plan) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.weeks }),
        qc.invalidateQueries({ queryKey: queryKeys.week(plan.week) }),
        qc.invalidateQueries({ queryKey: ['dayPlan', plan.week] }),
        qc.invalidateQueries({ queryKey: ['movements', plan.week] }),
      ]);
    },
  });
}

/** The server has no such job (it was reset since): nothing more to poll. */
export const jobGone = (e: unknown) => e instanceof ApiError && e.status === 404;

/** When to read a job again: as `jobPollInterval` says, and never once the server has lost it. */
export const jobRefetch = (state: { data?: JobStatus; error: unknown }, since: number, now = Date.now()) =>
  jobGone(state.error) ? false : jobPollInterval(state.data, since, now);

/** Polls a planning job while it runs; `since` is when it was started. */
export function useJob(id: string | null, since: number) {
  const client = useClient();
  return useQuery({
    queryKey: queryKeys.job(id ?? ''),
    queryFn: () => client.job(id!),
    enabled: id != null,
    refetchInterval: (q) => jobRefetch(q.state, since),
  });
}

/** Saves a day's log. Sends for one day run in order; different days don't wait on each other. */
export function useSaveDayLog(week: number, day: number) {
  return useMutation<unknown, Error, SaveDayLog>({ mutationKey: ['dayLog'], scope: { id: dayScope(week, day) } });
}

export const dayScope = (week: number, day: number) => `dayLog:${week}:${day}`;

export function usePlanDays() {
  const qc = useQueryClient();
  return useMutation<Job, Error, PlanDays>({
    mutationKey: ['planDays'],
    onSuccess: (_, v) => qc.invalidateQueries({ queryKey: queryKeys.week(v.week) }),
  });
}
