import { z } from 'zod';

import type { Plan } from '@/schema';
import {
  DayLog,
  DayLogSchema,
  DayLogStored,
  DayLogStoredSchema,
  DayPlan,
  DayPlanSchema,
  ErrorSchema,
  Job,
  JobSchema,
  JobStatus,
  JobStatusSchema,
  Library,
  LibrarySchema,
  Movements,
  MovementsSchema,
  Phase,
  PlanCheck,
  PlanCheckSchema,
  Profile,
  ProfileView,
  ProfileViewSchema,
  StoredProfileSchema,
  Week,
  Weeks,
  WeekSchema,
  WeeksSchema,
} from './schema';

/**
 * A refusal or failure from the API. `code` is the stable word the app branches
 * on (`stale`, `day_has_logs`, `daily_budget`, ...); `message` is the server's
 * words. `status` 0 is no response at all: offline, or the server is down.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Seconds the server asked to wait (`Retry-After`), when it did. */
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type ClientConfig = {
  /** The API's origin, no trailing slash: `http://localhost:8080`. */
  baseUrl: string;
  token?: string;
  /** Injected for tests; the global `fetch` otherwise. */
  fetch?: typeof fetch;
};

export type PutDayLogResult = { etag: string; stored: DayLogStored };

export type Client = {
  weeks(): Promise<Weeks>;
  week(week: number): Promise<Week>;
  /** null when the day has no plan. */
  dayPlan(week: number, day: number): Promise<DayPlan | null>;
  /** null when the day has no log. The ETag is what a replace must send back. */
  dayLog(week: number, day: number): Promise<{ log: DayLog; etag: string } | null>;
  /** `ifMatch` is the ETag of the day as last read or written, absent for a first write. */
  putDayLog(week: number, day: number, log: DayLog, ifMatch?: string): Promise<PutDayLogResult>;
  /** The same `idempotencyKey` again returns the job it started. */
  planDays(week: number, days: number[], idempotencyKey: string, phase?: Phase): Promise<Job>;
  job(id: string): Promise<JobStatus>;
  movements(week: number, day: number): Promise<Movements>;
  /** What the server's checks say about a pasted plan; stores nothing. */
  checkPlan(week: number, plan: Plan): Promise<PlanCheck>;
  /** Stores a pasted plan as the week's, whatever it replaces. The findings come back with it. */
  putPlan(week: number, plan: Plan): Promise<PlanCheck>;
  /** The stored document, as the server keeps it: what an edit starts from. Refused 404 `no_profile` when there is none yet. */
  profile(): Promise<Profile>;
  /** The profile for showing: movement ids in prose become names. */
  profileView(): Promise<ProfileView>;
  /** Replaces the profile with this whole document; the server keeps the old version. */
  putProfile(doc: Profile): Promise<void>;
  /** Every movement and every way of loading one: what the screens are drawn from. */
  library(): Promise<Library>;
};

export function createClient(config: ClientConfig): Client {
  const doFetch = config.fetch ?? fetch;

  async function call<T>(
    method: string,
    path: string,
    schema: z.ZodType<T>,
    opts: { body?: unknown; headers?: Record<string, string>; notFound?: 'null' } = {},
  ): Promise<{ value: T | null; headers: Headers }> {
    const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
    if (config.token) headers.Authorization = `Bearer ${config.token}`;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

    let res: Response;
    try {
      res = await doFetch(`${config.baseUrl}/v1${path}`, {
        method,
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      });
    } catch (e) {
      throw new ApiError(0, 'offline', (e as Error).message);
    }
    if (res.status === 404 && opts.notFound === 'null') return { value: null, headers: res.headers };

    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const err = ErrorSchema.safeParse(json);
      const retry = Number(res.headers.get('Retry-After'));
      throw new ApiError(
        res.status,
        err.success && err.data.code ? err.data.code : `http_${res.status}`,
        err.success ? err.data.error : res.statusText,
        Number.isFinite(retry) && retry > 0 ? retry : undefined,
      );
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      throw new ApiError(res.status, 'bad_response', `${method} ${path}: ${parsed.error.message}`);
    }
    return { value: parsed.data, headers: res.headers };
  }

  const value = async <T>(p: Promise<{ value: T | null }>) => (await p).value as T;

  return {
    weeks: () => value(call('GET', '/weeks', WeeksSchema)),

    week: (week) => value(call('GET', `/weeks/${week}`, WeekSchema)),

    dayPlan: async (week, day) =>
      (await call('GET', `/weeks/${week}/days/${day}/plan`, DayPlanSchema, { notFound: 'null' })).value,

    dayLog: async (week, day) => {
      const { value: log, headers } = await call('GET', `/weeks/${week}/days/${day}/log`, DayLogSchema, {
        notFound: 'null',
      });
      return log ? { log, etag: headers.get('ETag') ?? '' } : null;
    },

    putDayLog: async (week, day, log, ifMatch) => {
      const { value: stored, headers } = await call('PUT', `/weeks/${week}/days/${day}/log`, DayLogStoredSchema, {
        body: log,
        headers: ifMatch ? { 'If-Match': ifMatch } : {},
      });
      return { etag: headers.get('ETag') ?? '', stored: stored as DayLogStored };
    },

    planDays: (week, days, idempotencyKey, phase) =>
      value(
        call('POST', '/jobs', JobSchema, {
          body: { kind: 'plan', week, days, ...(phase ? { phase } : {}) },
          headers: { 'Idempotency-Key': idempotencyKey },
        }),
      ),

    job: (id) => value(call('GET', `/jobs/${encodeURIComponent(id)}`, JobStatusSchema)),

    checkPlan: (week, plan) => value(call('PUT', `/weeks/${week}/plan?dryRun=true`, PlanCheckSchema, { body: plan })),

    putPlan: (week, plan) => value(call('PUT', `/weeks/${week}/plan`, PlanCheckSchema, { body: plan })),

    movements: (week, day) => value(call('GET', `/weeks/${week}/days/${day}/movements`, MovementsSchema)),

    profile: () => value(call('GET', '/profile', StoredProfileSchema)),

    profileView: () => value(call('GET', '/profile/view', ProfileViewSchema)),

    putProfile: async (doc) => {
      await call('PUT', '/profile', z.unknown(), { body: doc });
    },

    library: () => value(call('GET', '/library', LibrarySchema)),
  };
}
