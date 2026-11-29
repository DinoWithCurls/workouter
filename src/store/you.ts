import { ApiError } from '@/api/client';
import type { Profile } from '@/api/schema';
import { getPattern } from '@/data';

/**
 * The rules of the You screen, as pure functions: each thing in the profile that
 * shapes the user's training as a card saying what the coach does with it, and the
 * profile itself as rows. The words follow what the planner does with each: a hold is
 * an instruction it follows, an issue evidence it weighs.
 */

export type CardLine = { label: string; text: string };
/** The profile entry a card stands for, which its buttons act on. */
export type CardTarget = { kind: 'issue' | 'hold' | 'excluded'; id: string };
export type ProfileCard = { key: string; kind: string; date: string; title: string; lines: CardLine[]; target?: CardTarget };

/** Movement ids and their names, from the server's view of the profile. */
export type MovementNames = Record<string, string> | undefined;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "27 Aug" from "2026-08-27"; anything else as it was written. */
export function dayMonth(iso: string | undefined): string {
  const m = iso?.match(/^\d{4}-(\d{2})-(\d{2})/);
  if (!m) return iso ?? '';
  return `${Number(m[2])} ${MONTHS[Number(m[1]) - 1]}`;
}

/** "27 Aug · week 5", or whichever half is known. */
const when = (iso?: string, week?: number) => [dayMonth(iso), week ? `week ${week}` : ''].filter(Boolean).join(' · ');

/** A movement's name: the server's, else the bundled library's, else its id in words. */
export const nameOf = (patternId: string, names?: MovementNames) =>
  names?.[patternId] ?? getPattern(patternId)?.name ?? patternId.replace(/_/g, ' ');

/** "Knee and achilles" from "knee-and-achilles-2026-08": an id, less its date, in words. */
export function titleFromId(id: string): string {
  const words = id.replace(/-\d{4}(-\d{2}){0,2}$/, '').replace(/[-_]/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const lines = (...ls: (CardLine | false | undefined)[]) => ls.filter((l): l is CardLine => !!l && !!l.text);

/** What the coach does with a hold, by its level. */
const HOLD_LEVEL: Record<string, string> = {
  hold: 'Keeps them, adds no weight',
  light: 'Keeps them, one rung lighter',
  block: 'Doesn’t plan them',
};

/** What a hold covers: the movements it names, else its scope as it was written. */
function holdAffects(h: NonNullable<Profile['holds']>[number], names?: MovementNames): string {
  const named = Array.isArray(h.movements) ? h.movements.filter((id): id is string => typeof id === 'string') : [];
  return named.length > 0 ? named.map((id) => nameOf(id, names)).join(', ') : (h.scope ?? '');
}

/**
 * The movements an issue touches. A fresh one has none yet: the coach works them out
 * at the next plan, and the card says so instead of leaving the line out.
 */
function affects(is: NonNullable<Profile['openIssues']>[number], names?: MovementNames): string {
  const observed = (is.observedOn ?? []).map((id) => nameOf(id, names)).join(', ');
  const patterns = Array.isArray(is.loadPatterns) && is.loadPatterns.length > 0;
  return observed || patterns ? observed : 'worked out at the next plan';
}

/**
 * What is shaping the training right now, in the order the planner weighs it: what
 * the user asked for (holds), then open issues. Both can be edited and both end.
 */
export function rightNowCards(p: Profile | undefined, names?: MovementNames): ProfileCard[] {
  if (!p) return [];
  const holds = (p.holds ?? []).map(
    (h): ProfileCard => ({
      key: `hold:${h.id}`,
      kind: 'Hold',
      date: when(h.said, h.week),
      title: h.text,
      target: { kind: 'hold', id: h.id },
      lines: lines(
        { label: 'Affects', text: holdAffects(h, names) },
        { label: 'The coach', text: HOLD_LEVEL[h.level ?? 'hold'] ?? h.level ?? '' },
        { label: 'Ends when', text: h.endsWhen ?? '' },
      ),
    }),
  );
  const issues = (p.openIssues ?? []).map(
    (is): ProfileCard => ({
      key: `issue:${is.id}`,
      kind: 'Issue',
      date: when(is.reported, is.week),
      title: titleFromId(is.id),
      target: { kind: 'issue', id: is.id },
      lines: lines(
        { label: 'What', text: is.text },
        { label: 'Affects', text: affects(is, names) },
        { label: 'The coach', text: is.handling ?? '' },
        { label: 'Clears when', text: is.clearsWhen ?? '' },
      ),
    }),
  );
  return [...holds, ...issues];
}

/** What holds until the user changes it: movements never planned, then the ones never put first. */
export function alwaysCards(p: Profile | undefined, names?: MovementNames): ProfileCard[] {
  if (!p) return [];
  const excluded = (p.excludedMovements ?? []).map(
    (e): ProfileCard => ({
      key: `excluded:${e.patternId}`,
      kind: 'Never planned',
      date: '',
      title: nameOf(e.patternId, names),
      target: { kind: 'excluded', id: e.patternId },
      lines: lines(
        { label: 'Why', text: e.reason ?? '' },
        { label: 'Instead', text: e.prescribeInstead ? nameOf(e.prescribeInstead, names) : '' },
      ),
    }),
  );
  const first = p.deferredInPractice?.patternIds.length
    ? [
        {
          key: 'never-first',
          kind: 'Never first',
          date: '',
          title: p.deferredInPractice.patternIds.map((id) => nameOf(id, names)).join(', '),
          lines: lines({ label: 'The coach', text: p.deferredInPractice.handling ?? 'Never puts these first in a session' }),
        },
      ]
    : [];
  return [...excluded, ...first];
}

/** What has cleared, newest first: kept so a recurrence is recognised. */
export function clearedCards(p: Profile | undefined): ProfileCard[] {
  return [...(p?.retiredIssues ?? [])]
    .sort((a, b) => (b.retired ?? '').localeCompare(a.retired ?? ''))
    .map((r) => ({
      key: `cleared:${r.id}`,
      kind: 'Cleared',
      date: dayMonth(r.retired),
      title: titleFromId(r.id),
      lines: lines({ label: 'What', text: r.text }, { label: 'Why', text: r.why ?? '' }),
    }));
}

/** The time away still to come: its last day and note, or null once that day has passed. `today` is "YYYY-MM-DD". */
export function awayNow(p: Profile | undefined, today: string): { until: string; note: string } | null {
  const until = p?.availability?.awayUntil;
  return until && until >= today ? { until, note: p?.availability?.note ?? '' } : null;
}

/** "Away until 1 Sep", or not set once that day has passed. */
export function awayText(p: Profile | undefined, today: string): string {
  const away = awayNow(p, today);
  return away ? `Away until ${dayMonth(away.until)}` : 'Away · not set';
}

/* ----------------------------------------------------------------- profile */

type ProfileField = 'weight' | 'height' | 'trainingAge' | 'goals' | 'days' | 'split' | 'budget';
type ProfileRow = { key: ProfileField; label: string; value: string; editable: boolean };

/** The rows that are edited together, in one sheet. */
export const SCHEDULE_FIELDS: ProfileField[] = ['days', 'split', 'budget'];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const kg = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} kg`;

/** The days with a time in the budget, in the order the profile lists them. */
export const budgetDays = (p: Profile | undefined) =>
  Object.entries(p?.schedule?.sessionBudget ?? {}).flatMap(([day, b]) => (typeof b.minutes === 'number' && b.minutes > 0 ? [{ day, minutes: b.minutes }] : []));

/**
 * Bodyweight, height, training age, goals, days per week, the split and time per day,
 * as the coach reads them. The first four are shown even when empty, to be filled in;
 * the schedule rows only when the profile has them, and all three open the one sheet
 * that edits them together.
 */
export function profileRows(p: Profile | undefined): ProfileRow[] {
  if (!p) return [];
  const s = p.schedule;
  const days = s?.daysPerWeek ?? (s?.split?.length ? s.split.filter((d) => d !== 'rest').length : undefined);
  const rows: ProfileRow[] = [
    { key: 'weight', label: 'Bodyweight', value: p.body?.weightKg ? kg(p.body.weightKg) : '', editable: true },
    { key: 'height', label: 'Height', value: p.body?.heightCm ? `${p.body.heightCm} cm` : '', editable: true },
    { key: 'trainingAge', label: 'Training age', value: p.body?.trainingAge ? cap(p.body.trainingAge) : '', editable: true },
    { key: 'goals', label: 'Goals', value: (p.goals ?? []).map(cap).join('\n'), editable: true },
    { key: 'days', label: 'Days per week', value: days ? String(days) : '', editable: true },
    { key: 'split', label: 'Split', value: (s?.split ?? []).map(cap).join(', '), editable: true },
    { key: 'budget', label: 'Time per day', value: budgetDays(p).map((b) => `${cap(b.day)} ${b.minutes} min`).join(' · '), editable: true },
  ];
  return rows.filter((r) => r.value || (r.editable && !SCHEDULE_FIELDS.includes(r.key)));
}

/* ------------------------------------------------------------------- saving */

/** What to tell the user when a save did not go through: the server's own words when it gave them. */
export function saveFailure(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 0) return 'Can’t reach the server, so nothing was saved.';
    if (e.status === 401) return "This app is set up for another phone, so nothing was saved.";
    if (e.status === 400 || e.status === 409 || e.status === 413 || e.status === 422) return e.message;
    return 'The server had a problem, and nothing was saved. Try again in a moment.';
  }
  return e instanceof Error ? e.message : 'Something went wrong, and nothing was saved.';
}
