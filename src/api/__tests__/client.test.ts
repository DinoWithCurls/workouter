import { example } from '../__fixtures__/examples';
import { validPlanJson } from '@/schema/__fixtures__/plan';
import type { Plan } from '@/schema';
import { ApiError, createClient } from '../client';
import { DayLog } from '../schema';

type Call = { url: string; init: RequestInit };

/** A fetch that answers from a list and records what it was asked. */
function fakeFetch(...answers: { status: number; body?: unknown; headers?: Record<string, string> }[]) {
  const calls: Call[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const a = answers.shift();
    if (!a) throw new Error('network down');
    return new Response(a.body === undefined ? null : JSON.stringify(a.body), {
      status: a.status,
      headers: a.headers,
    });
  }) as unknown as typeof fetch;
  return { f, calls };
}

const headerOf = (c: Call, name: string) => (c.init.headers as Record<string, string>)[name];

describe('the API client', () => {
  it('sends the token and reads a week', async () => {
    const { f, calls } = fakeFetch({ status: 200, body: example('week.json') });
    const week = await createClient({ baseUrl: 'http://api', token: 't', fetch: f }).week(8);
    expect(week.days).toHaveLength(3);
    expect(calls[0].url).toBe('http://api/v1/weeks/8');
    expect(headerOf(calls[0], 'Authorization')).toBe('Bearer t');
  });

  it('reads the movement library', async () => {
    const { f, calls } = fakeFetch({ status: 200, body: example('library.json') });
    const library = await createClient({ baseUrl: 'http://api', fetch: f }).library();
    expect(calls[0].url).toBe('http://api/v1/library');
    expect(library.movements.map((m) => m.id)).toEqual(['dip', 'lat_pulldown']);
    expect(library.implements.assist_stack.beyondStep).toBeNull();
  });

  it('reads a missing plan or log as null, not an error', async () => {
    const { f } = fakeFetch({ status: 404, body: { error: 'no', code: 'not_found' } }, { status: 404 });
    const c = createClient({ baseUrl: 'http://api', fetch: f });
    expect(await c.dayPlan(8, 2)).toBeNull();
    expect(await c.dayLog(8, 2)).toBeNull();
  });

  it('carries the ETag both ways on a day log', async () => {
    const { f, calls } = fakeFetch(
      { status: 200, body: example('day-log.json'), headers: { ETag: '"a"' } },
      { status: 200, body: example('day-log-stored.json'), headers: { ETag: '"b"' } },
    );
    const c = createClient({ baseUrl: 'http://api', fetch: f });
    const got = await c.dayLog(8, 1);
    expect(got?.etag).toBe('"a"');
    const put = await c.putDayLog(8, 1, got!.log, got!.etag);
    expect(headerOf(calls[1], 'If-Match')).toBe('"a"');
    expect(calls[1].init.method).toBe('PUT');
    expect(put.etag).toBe('"b"');
  });

  it('turns a refusal into its code, and keeps Retry-After', async () => {
    const { f } = fakeFetch(
      { status: 412, body: { error: 'changed', code: 'stale' } },
      { status: 429, body: { error: 'budget', code: 'daily_budget' }, headers: { 'Retry-After': '3600' } },
    );
    const c = createClient({ baseUrl: 'http://api', fetch: f });
    await expect(c.putDayLog(8, 1, example('day-log.json') as DayLog, '"old"')).rejects.toMatchObject({
      status: 412,
      code: 'stale',
    });
    await expect(c.planDays(8, [1], 'k')).rejects.toMatchObject({ status: 429, code: 'daily_budget', retryAfter: 3600 });
  });

  it('says offline when there is no response', async () => {
    const { f } = fakeFetch();
    const err = await createClient({ baseUrl: 'http://api', fetch: f }).week(8).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 0, code: 'offline' });
  });

  it('sends the idempotency key with a planning request', async () => {
    const { f, calls } = fakeFetch({ status: 202, body: example('job.json') });
    const job = await createClient({ baseUrl: 'http://api', fetch: f }).planDays(8, [1, 2], 'key-1');
    expect(job.status).toBe('running');
    expect(headerOf(calls[0], 'Idempotency-Key')).toBe('key-1');
    expect(calls[0].init.body).toBe('{"kind":"plan","week":8,"days":[1,2]}');
  });

  it('sends the kind of week only when one is asked for', async () => {
    const { f, calls } = fakeFetch({ status: 202, body: example('job.json') });
    await createClient({ baseUrl: 'http://api', fetch: f }).planDays(8, [1], 'key-1', 'ease');
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ kind: 'plan', week: 8, days: [1], phase: 'ease' });
  });

  it('refuses a response that does not match the contract', async () => {
    const { f } = fakeFetch({ status: 200, body: { week: 'eight' } });
    await expect(createClient({ baseUrl: 'http://api', fetch: f }).week(8)).rejects.toMatchObject({ code: 'bad_response' });
  });

  describe('the profile', () => {
    // A stored profile with keys the app has no schema for, nested and in an odd order.
    const doc = {
      zeta: { deep: [1, { kept: true }] },
      body: { weightKg: 80, bodyFat: { pct: 18 } },
      openIssues: [{ id: 'a', text: 'Aches.', severity: 3 }],
    };

    it('reads the stored document as it came, not rebuilt', async () => {
      const { f, calls } = fakeFetch({ status: 200, body: doc });
      const got = await createClient({ baseUrl: 'http://api', token: 't', fetch: f }).profile();
      expect(calls[0].url).toBe('http://api/v1/profile');
      expect(JSON.stringify(got)).toBe(JSON.stringify(doc));
    });

    it('refuses a profile that is not one', async () => {
      const { f } = fakeFetch({ status: 200, body: { holds: 'none' } });
      await expect(createClient({ baseUrl: 'http://api', fetch: f }).profile()).rejects.toMatchObject({ code: 'bad_response' });
    });

    it('reads the view with its names', async () => {
      const { f, calls } = fakeFetch({ status: 200, body: { profile: doc, names: { deadlift: 'Deadlift' } } });
      const view = await createClient({ baseUrl: 'http://api', fetch: f }).profileView();
      expect(calls[0].url).toBe('http://api/v1/profile/view');
      expect(view.names).toEqual({ deadlift: 'Deadlift' });
      expect(view.profile.openIssues?.[0].text).toBe('Aches.');
    });

    it('sends the whole document with a PUT', async () => {
      const { f, calls } = fakeFetch({ status: 200, body: { ok: true } });
      await createClient({ baseUrl: 'http://api', token: 't', fetch: f }).putProfile(doc);
      expect(calls[0].url).toBe('http://api/v1/profile');
      expect(calls[0].init.method).toBe('PUT');
      expect(headerOf(calls[0], 'Content-Type')).toBe('application/json');
      expect(headerOf(calls[0], 'Authorization')).toBe('Bearer t');
      expect(calls[0].init.body).toBe(JSON.stringify(doc));
    });

    it('accepts a PUT answered with nothing', async () => {
      const { f } = fakeFetch({ status: 200 });
      await expect(createClient({ baseUrl: 'http://api', fetch: f }).putProfile(doc)).resolves.toBeUndefined();
    });

    it('turns a refused PUT into its status and the server’s words', async () => {
      const { f } = fakeFetch(
        { status: 422, body: { error: 'Too big for a day.', code: 'planning_request_too_big' } },
        { status: 413, body: { error: 'A string is over 2000 characters.' } },
        { status: 400, body: { error: 'Unknown key.', code: 'invalid' } },
      );
      const c = createClient({ baseUrl: 'http://api', fetch: f });
      await expect(c.putProfile(doc)).rejects.toMatchObject({ status: 422, code: 'planning_request_too_big', message: 'Too big for a day.' });
      await expect(c.putProfile(doc)).rejects.toMatchObject({ status: 413, code: 'http_413', message: 'A string is over 2000 characters.' });
      await expect(c.putProfile(doc)).rejects.toMatchObject({ status: 400, code: 'invalid' });
    });
  });

  describe('a pasted plan', () => {
    const plan = validPlanJson as unknown as Plan;
    const finding = { severity: 'warn', where: 'day 3 · leg_press', message: 'Up 10 kg in a week.' };

    it('asks for the server’s checks with dryRun, sending the plan', async () => {
      const { f, calls } = fakeFetch({ status: 200, body: { findings: [finding] } });
      const got = await createClient({ baseUrl: 'http://api', token: 't', fetch: f }).checkPlan(3, plan);
      expect(calls[0].url).toBe('http://api/v1/weeks/3/plan?dryRun=true');
      expect(calls[0].init.method).toBe('PUT');
      expect(calls[0].init.body).toBe(JSON.stringify(plan));
      expect(headerOf(calls[0], 'Authorization')).toBe('Bearer t');
      expect(got).toEqual({ findings: [finding] });
    });

    it('stores the plan without dryRun, and says it was stored', async () => {
      const { f, calls } = fakeFetch({ status: 200, body: { stored: true, findings: [] } });
      const got = await createClient({ baseUrl: 'http://api', fetch: f }).putPlan(3, plan);
      expect(calls[0].url).toBe('http://api/v1/weeks/3/plan');
      expect(got).toEqual({ stored: true, findings: [] });
    });

    it('reads no findings, which Go sends as null, as an empty list', async () => {
      const { f } = fakeFetch({ status: 200, body: { findings: null } }, { status: 200, body: { stored: true } });
      const c = createClient({ baseUrl: 'http://api', fetch: f });
      expect((await c.checkPlan(3, plan)).findings).toEqual([]);
      expect((await c.putPlan(3, plan)).findings).toEqual([]);
    });

    it('refuses a finding that is not one', async () => {
      const { f } = fakeFetch({ status: 200, body: { findings: [{ severity: 'info', where: 'x', message: 'y' }] } });
      await expect(createClient({ baseUrl: 'http://api', fetch: f }).checkPlan(3, plan)).rejects.toMatchObject({ code: 'bad_response' });
    });

    it('turns a wrong shape and an open planning job into their code and the server’s words', async () => {
      const { f } = fakeFetch(
        { status: 400, body: { error: 'plan.week is 4, the URL says 3.', code: 'invalid' } },
        { status: 409, body: { error: 'The coach is planning a day. Try again when it is done.', code: 'planning' } },
      );
      const c = createClient({ baseUrl: 'http://api', fetch: f });
      await expect(c.putPlan(3, plan)).rejects.toMatchObject({ status: 400, message: 'plan.week is 4, the URL says 3.' });
      await expect(c.putPlan(3, plan)).rejects.toMatchObject({ status: 409, code: 'planning' });
    });
  });

  describe('a server with no profile', () => {
    it('answers 404 no_profile, which is its own refusal and not an empty profile', async () => {
      const { f } = fakeFetch({ status: 404, body: { error: 'No profile yet.', code: 'no_profile' } });
      await expect(createClient({ baseUrl: 'http://api', fetch: f }).profile()).rejects.toMatchObject({ status: 404, code: 'no_profile' });
    });
  });
});
