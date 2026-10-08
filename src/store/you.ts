import type { Bodyweight, Profile } from '@/api/schema';
import { getPattern } from '@/data';

/**
 * The rules of the You screen, as pure functions: each thing in the profile that
 * shapes his training as a card saying what the coach does with it, and the profile
 * itself as rows. The words follow what the planner reads (`dayctx/person.go`):
 * a hold is an instruction it follows, an issue evidence it weighs.
 */

export type Line = { label: string; text: string };
export type Card = { key: string; kind: string; date: string; title: string; lines: Line[] };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "27 Aug" from "2026-08-27"; anything else as it was written. */
export function dayMonth(iso: string | undefined): string {
  const m = iso?.match(/^\d{4}-(\d{2})-(\d{2})/);
  if (!m) return iso ?? '';
  return `${Number(m[2])} ${MONTHS[Number(m[1]) - 1]}`;
}

/** "27 Aug · week 5", or whichever half is known. */
const when = (iso?: string, week?: number) => [dayMonth(iso), week ? `week ${week}` : ''].filter(Boolean).join(' · ');

const nameOf = (patternId: string) => getPattern(patternId)?.name ?? patternId.replace(/_/g, ' ');

/** "Knee and achilles" from "knee-and-achilles-2026-08": an id, less its date, in words. */
export function titleFromId(id: string): string {
  const words = id.replace(/-\d{4}(-\d{2}){0,2}$/, '').replace(/[-_]/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const lines = (...ls: (Line | false | undefined)[]) => ls.filter((l): l is Line => !!l && !!l.text);

/** What the coach does with a hold, by its level. */
const HOLD_LEVEL: Record<string, string> = {
  hold: 'Keeps them, adds no weight',
  light: 'Keeps them, one rung lighter',
  block: 'Doesn’t plan them',
};

/**
 * Everything shaping his training now, in the order the planner weighs it: what he
 * asked for (holds), then open issues, then movements never planned, then the
 * ones never put first.
 */
export function constraintCards(p: Profile | undefined): Card[] {
  if (!p) return [];
  const holds = (p.holds ?? []).map(
    (h): Card => ({
      key: `hold:${h.id}`,
      kind: 'Hold',
      date: when(h.said, h.week),
      title: h.text,
      lines: lines(
        { label: 'Affects', text: h.scope ?? '' },
        { label: 'The coach', text: HOLD_LEVEL[h.level ?? 'hold'] ?? h.level ?? '' },
        { label: 'Ends when', text: h.endsWhen ?? '' },
      ),
    }),
  );
  const issues = (p.openIssues ?? []).map(
    (is): Card => ({
      key: `issue:${is.id}`,
      kind: 'Issue',
      date: when(is.reported, is.week),
      title: titleFromId(is.id),
      lines: lines(
        { label: 'What', text: is.text },
        { label: 'Affects', text: (is.observedOn ?? []).map(nameOf).join(', ') },
        { label: 'The coach', text: is.handling ?? '' },
        { label: 'Clears when', text: is.clearsWhen ?? '' },
      ),
    }),
  );
  const excluded = (p.excludedMovements ?? []).map(
    (e): Card => ({
      key: `excluded:${e.patternId}`,
      kind: 'Never planned',
      date: '',
      title: nameOf(e.patternId),
      lines: lines(
        { label: 'Why', text: e.reason ?? '' },
        { label: 'Instead', text: e.prescribeInstead ? nameOf(e.prescribeInstead) : '' },
      ),
    }),
  );
  const first = p.deferredInPractice?.patternIds.length
    ? [
        {
          key: 'never-first',
          kind: 'Never first',
          date: '',
          title: p.deferredInPractice.patternIds.map(nameOf).join(', '),
          lines: lines({ label: 'The coach', text: p.deferredInPractice.handling ?? 'Never puts these first in a session' }),
        },
      ]
    : [];
  return [...holds, ...issues, ...excluded, ...first];
}

/** What has cleared, newest first: kept so a recurrence is recognised. */
export function clearedCards(p: Profile | undefined): Card[] {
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

/** "Away until 1 Sep", or not set once that day has passed. `today` is "YYYY-MM-DD". */
export function awayText(p: Profile | undefined, today: string): string {
  const until = p?.availability?.awayUntil;
  return until && until >= today ? `Away until ${dayMonth(until)}` : 'Away · not set';
}

/* ----------------------------------------------------------------- profile */

export type BodyweightRow = { kg: string; when: string; before: string[] } | null;

const kg = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} kg`;

/**
 * The latest reading large, the two before it small. With no readings yet, the
 * profile's own weight, said to be that.
 */
export function bodyweightRow(readings: Bodyweight | undefined, p: Profile | undefined): BodyweightRow {
  const [latest, ...rest] = readings?.readings ?? [];
  if (latest) {
    return { kg: kg(latest.kg), when: dayMonth(latest.measuredAt), before: rest.slice(0, 2).map((r) => `${kg(r.kg)} · ${dayMonth(r.measuredAt)}`) };
  }
  const w = p?.body?.weightKg;
  return w ? { kg: kg(w), when: 'in your profile', before: [] } : null;
}

export type ProfileRow = { label: string; value: string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Height, training age, goals, schedule and time per day, as the coach reads them. */
export function profileRows(p: Profile | undefined): ProfileRow[] {
  if (!p) return [];
  const s = p.schedule;
  const budget = Object.entries(s?.sessionBudget ?? {})
    .filter(([, b]) => b.minutes)
    .map(([day, b]) => `${cap(day)} ${b.minutes} min`)
    .join(' · ');
  return [
    { label: 'Height', value: p.body?.heightCm ? `${p.body.heightCm} cm` : '' },
    { label: 'Training age', value: p.body?.trainingAge ? cap(p.body.trainingAge) : '' },
    { label: 'Goals', value: (p.goals ?? []).map(cap).join('\n') },
    {
      label: 'Schedule',
      value: s?.split?.length ? `${s.daysPerWeek ?? s.split.filter((d) => d !== 'rest').length} days · ${s.split.map(cap).join(', ')}` : '',
    },
    { label: 'Time per day', value: budget },
  ].filter((r) => r.value);
}
