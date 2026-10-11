import type { Profile } from '@/api/schema';

/**
 * Changes to the stored profile, as pure functions: the document the server holds in,
 * the document to send back out. Each touches exactly the field it names and returns
 * everything else as it came, including keys the app has no schema for, because the
 * whole document is what gets saved. The input is never modified.
 */

/** What an edit asked for is no longer in the profile, say because it changed meanwhile. */
export class EntryGone extends Error {
  constructor(what: string) {
    super(`That ${what} is no longer in your profile.`);
    this.name = 'EntryGone';
  }
}

/** The ranges the sheets offer. The server is the judge of what it accepts. */
export const LIMITS = {
  weightKg: { min: 30, max: 250, step: 0.5 },
  heightCm: { min: 100, max: 250, step: 1 },
  awayDays: { min: 1, max: 60, step: 1 },
} as const;

/** The text of a field as it is kept: no space round it. */
const clean = (s: string) => s.trim();

/** An entry must still say what it is. */
const needText = (text: string) => {
  if (!clean(text)) throw new Error('Say what it is first.');
};

/** `obj` with `key` set to `value`, or with `key` gone when `value` is empty. */
function withText<T extends Record<string, unknown>>(obj: T, key: string, value: string): T {
  const v = clean(value);
  if (v) return obj[key] === v ? obj : { ...obj, [key]: v };
  if (!(key in obj)) return obj;
  const { [key]: _gone, ...rest } = obj;
  return rest as T;
}

/* --------------------------------------------------------------- constraints */

/** Rewrites an issue's text, and when it clears (blank removes that). */
export function editIssue(doc: Profile, id: string, to: { text: string; clearsWhen: string }): Profile {
  needText(to.text);
  const issues = doc.openIssues ?? [];
  if (!issues.some((i) => i.id === id)) throw new EntryGone('issue');
  return {
    ...doc,
    openIssues: issues.map((i) => (i.id === id ? withText(withText(i, 'text', to.text), 'clearsWhen', to.clearsWhen) : i)),
  };
}

/**
 * Moves an issue from `openIssues` to the end of `retiredIssues`, with every field
 * it had, the day it cleared (`today`, "YYYY-MM-DD") and, when given, why.
 */
export function clearIssue(doc: Profile, id: string, today: string, why = ''): Profile {
  const issue = (doc.openIssues ?? []).find((i) => i.id === id);
  if (!issue) throw new EntryGone('issue');
  const retired = withText({ ...issue, retired: today }, 'why', why);
  return {
    ...doc,
    openIssues: (doc.openIssues ?? []).filter((i) => i.id !== id),
    retiredIssues: [...(doc.retiredIssues ?? []), retired],
  };
}

/** Rewrites a hold's text, and when it ends (blank removes that). */
export function editHold(doc: Profile, id: string, to: { text: string; endsWhen: string }): Profile {
  needText(to.text);
  const holds = doc.holds ?? [];
  if (!holds.some((h) => h.id === id)) throw new EntryGone('hold');
  return {
    ...doc,
    holds: holds.map((h) => (h.id === id ? withText(withText(h, 'text', to.text), 'endsWhen', to.endsWhen) : h)),
  };
}

/** Takes a movement off the never-planned list. */
export function allowMovement(doc: Profile, patternId: string): Profile {
  const list = doc.excludedMovements ?? [];
  if (!list.some((e) => e.patternId === patternId)) throw new EntryGone('movement');
  return { ...doc, excludedMovements: list.filter((e) => e.patternId !== patternId) };
}

/* ---------------------------------------------------------------- time away */

/** Away until `until` ("YYYY-MM-DD"), with a note when there is one. */
export function setAway(doc: Profile, until: string, note: string): Profile {
  return { ...doc, availability: withText({ ...doc.availability, awayUntil: until }, 'note', note) };
}

/** Not away: removes the date and the note, and `availability` itself if nothing else is in it. */
export function clearAway(doc: Profile): Profile {
  if (!doc.availability) return doc;
  const { awayUntil: _until, note: _note, ...rest } = doc.availability;
  const { availability: _old, ...others } = doc;
  return Object.keys(rest).length ? { ...others, availability: rest } : others;
}

/* ------------------------------------------------------------------ profile */

export const setWeight = (doc: Profile, kg: number): Profile => ({ ...doc, body: { ...doc.body, weightKg: kg } });

export const setHeight = (doc: Profile, cm: number): Profile => ({ ...doc, body: { ...doc.body, heightCm: cm } });

/** Training age in the user’s words; blank removes it. */
export const setTrainingAge = (doc: Profile, text: string): Profile => ({
  ...doc,
  body: withText({ ...doc.body }, 'trainingAge', text),
});

/** Goals from the lines of `text`: trimmed, blank lines dropped. */
export function goalsFromText(text: string): string[] {
  return text.split(/\r?\n/).map(clean).filter(Boolean);
}

export const setGoals = (doc: Profile, text: string): Profile => ({ ...doc, goals: goalsFromText(text) });

/* --------------------------------------------------------------------- dates */

/** A date as "YYYY-MM-DD" on the phone's calendar, not UTC's. */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The day `n` days after `from` ("YYYY-MM-DD"), by the calendar. */
export function addDays(from: string, n: number): string {
  const [y, m, d] = from.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + n));
}

/** Whole days from `from` to `to`, both "YYYY-MM-DD"; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const at = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((at(to) - at(from)) / 86_400_000);
}
