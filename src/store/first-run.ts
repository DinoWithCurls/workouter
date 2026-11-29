import type { Profile } from '@/api/schema';

import { addIssue, exercisesFor, localDate, LONG_DAY_EXTRA, splitFor } from './profile-edit';

/**
 * The rules of First run, as pure functions: what each step offers, how a stored
 * profile reads as answers, and how answers go back into the stored document. The
 * screen draws these and decides nothing.
 */

const GOALS = ['Strength', 'Muscle', 'Fat loss'] as const;
const EXPERIENCE = ['New to lifting', 'Under a year', 'About a year', 'Several years'] as const;
const MAX_GOALS = 3;

/** The days a week the picker offers. A stored number outside them is shown too. */
const DAY_COUNTS = [3, 4, 5, 6] as const;

type SplitOption = { label: string; days: string[] };

/**
 * The split offered for a number of training days: push, pull, legs, round again,
 * as the You screen sets it. Those are the only day types the planner narrows the
 * movements by; an "upper" day would be planned from the whole library.
 */
const SPLITS: Record<number, SplitOption[]> = Object.fromEntries(
  DAY_COUNTS.map((d) => [d, [{ label: d === 6 ? 'Push, Pull, Legs ×2' : spoken(splitFor(d)), days: splitFor(d) }]]),
);

/** A split's days as the user reads them: "Push, Pull, Legs, Full". */
function spoken(days: string[]): string {
  return days.map((d) => d.charAt(0).toUpperCase() + d.slice(1)).join(', ');
}

export type Answers = {
  goals: string[];
  /** Null until one is picked; nothing is written then. */
  experience: string | null;
  days: number;
  /** The training days' types only: `schedule.split` is these, then rest. */
  split: string[];
  minutes: number;
  longDay: boolean;
  /** The last training day's minutes when it is the longer one. */
  lastMinutes: number;
  heightCm: number;
  weightKg: number;
  /** What hurts, told before the first plan; added to the open issues, never replacing one. */
  issues: NewIssue[];
};

/** One thing that hurts, as the You screen's Something hurts takes it. */
export type NewIssue = { area: string; kind: string; note: string };

const stringsIn = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/**
 * A stored profile as answers, so every step starts where the profile is. With no
 * profile there is nothing to start from, and the steps start at plain defaults.
 */
export function answersFrom(profile: Profile | null): Answers {
  const schedule = profile?.schedule;
  const stored = stringsIn(schedule?.split);
  const days = schedule?.daysPerWeek ?? (stored.filter((d) => d !== 'rest').length || 4);
  const weekday = schedule?.sessionBudget?.weekday?.minutes;
  const last = schedule?.sessionBudget?.saturday?.minutes;
  const minutes = weekday ?? 60;
  const longDay = weekday != null && last != null && last > weekday;
  return {
    goals: stringsIn(profile?.goals),
    experience: profile?.body?.trainingAge ?? null,
    days,
    split: stored.length >= days ? stored.slice(0, days) : (SPLITS[days]?.[0].days ?? []),
    minutes,
    longDay,
    lastMinutes: last != null && last > minutes ? last : minutes + LONG_DAY_EXTRA,
    heightCm: profile?.body?.heightCm ?? 170,
    weightKg: profile?.body?.weightKg ?? 70,
    issues: [],
  };
}

/** What the goal buttons show: the three, then any stored goal that isn't one of them. */
export const goalOptions = (initial: Answers): string[] => [
  ...GOALS,
  ...initial.goals.filter((g) => !(GOALS as readonly string[]).includes(g)),
];

/** The same, for experience: a stored answer in the user's own words is an option of its own. */
export const experienceOptions = (initial: Answers): string[] => [
  ...EXPERIENCE,
  ...(initial.experience && !(EXPERIENCE as readonly string[]).includes(initial.experience) ? [initial.experience] : []),
];

/** The day counts the picker shows: the four, and a stored count that isn't one of them. */
export const dayCounts = (initial: Answers): number[] =>
  (DAY_COUNTS as readonly number[]).includes(initial.days)
    ? [...DAY_COUNTS]
    : [...DAY_COUNTS, initial.days].sort((a, b) => a - b);

const sameDays = (a: string[], b: string[]) => a.length === b.length && a.every((d, i) => d === b[i]);

/** What a split is called: the offered name, or its days spoken when it is the user's own. */
const splitLabel = (days: number, split: string[]) =>
  SPLITS[days]?.find((o) => sameDays(o.days, split))?.label ?? spoken(split);

/** The splits for `days`; the stored one is offered, selected, when it is none of them. */
export function splitOptions(days: number, initial: Answers): SplitOption[] {
  const offered = SPLITS[days] ?? [];
  const own = days === initial.days && !offered.some((o) => sameDays(o.days, initial.split));
  return own ? [{ label: spoken(initial.split), days: initial.split }, ...offered] : offered;
}

/** Choosing a day count: its default split, or the stored split when going back to the stored count. */
export const splitForDays = (days: number, initial: Answers): string[] =>
  days === initial.days ? initial.split : (SPLITS[days]?.[0].days ?? []);

/** Toggling a goal: at most three, the oldest pick making way for a new one. */
export const toggleGoal = (goals: string[], goal: string): string[] =>
  goals.includes(goal) ? goals.filter((g) => g !== goal) : [...goals, goal].slice(-MAX_GOALS);

/** The Ready step's lines. */
export function readySummary(a: Answers): { label: string; value: string }[] {
  return [
    { label: 'Goals', value: a.goals.join(', ') || 'none picked' },
    { label: 'Experience', value: a.experience ?? 'not said' },
    { label: 'Schedule', value: `${a.days} days · ${splitLabel(a.days, a.split)}` },
    { label: 'Time', value: `${a.minutes} min a day${a.longDay ? `, last day ${a.lastMinutes}` : ''}` },
    { label: 'Body', value: `${a.heightCm} cm · ${a.weightKg} kg` },
    { label: 'Hurting', value: a.issues.map((i) => `${i.area}, ${i.kind.toLowerCase()}`).join('; ') || 'nothing' },
  ];
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

type Doc = Record<string, unknown>;

/** `parent[key]` as an object, made if it isn't there. Keys already in it keep their place. */
function child(parent: Doc, key: string): Doc {
  const value = parent[key];
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Doc;
  return (parent[key] = {}) as Doc;
}

/** A session's budget: its minutes, and the exercises that fit. Other keys, and sets once there, stay. */
function setBudget(schedule: Doc, which: 'weekday' | 'saturday', minutes: number) {
  const day = child(child(schedule, 'sessionBudget'), which);
  day.minutes = minutes;
  day.exercises = exercisesFor(minutes);
  day.sets ??= 3;
}

/**
 * The stored document with the answers that changed since `initial` written into a
 * copy of it, and nothing else touched: open issues, holds, notes, keys this app has
 * no schema for and the order of all of them come back as they were. With no taps the
 * result is the stored document, byte for byte. With no stored document (`null`) there
 * is nothing to keep, so every answer is written. What hurts is added after the open
 * issues already there, dated `when`.
 */
export function mergeAnswers(
  stored: Profile | null,
  initial: Answers,
  now: Answers,
  when: { today: string; week: number } = { today: localDate(new Date()), week: 1 },
): Profile {
  const doc = JSON.parse(JSON.stringify(stored ?? {})) as Doc;
  const fresh = stored == null;

  if (fresh || !sameSet(now.goals, initial.goals)) doc.goals = now.goals;

  if (now.experience != null && (fresh || now.experience !== initial.experience)) {
    child(doc, 'body').trainingAge = now.experience;
  }

  if (fresh || now.days !== initial.days || !sameDays(now.split, initial.split)) {
    const schedule = child(doc, 'schedule');
    schedule.daysPerWeek = now.days;
    schedule.split = [...now.split, ...Array<string>(Math.max(0, 7 - now.days)).fill('rest')];
  }

  const last = (a: Answers) => (a.longDay ? a.lastMinutes : a.minutes);
  if (fresh || now.minutes !== initial.minutes) setBudget(child(doc, 'schedule'), 'weekday', now.minutes);
  if (fresh || last(now) !== last(initial)) setBudget(child(doc, 'schedule'), 'saturday', last(now));

  if (fresh || now.heightCm !== initial.heightCm) child(doc, 'body').heightCm = now.heightCm;
  if (fresh || now.weightKg !== initial.weightKg) child(doc, 'body').weightKg = now.weightKg;

  // Each one as the You screen adds it, dated to the week it applies from.
  return now.issues.reduce((p, issue) => addIssue(p, issue, when.today, when.week), doc as Profile);
}
