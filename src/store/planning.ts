import type { JobStatus, JobStep, Phase } from '@/api/schema';
import { defaultImplementFor, getPattern } from '@/data';
import type { PlanDay, PlanExercise } from '@/schema';

import { parseTargetReps } from './log';
import { clockText, equipmentCopy, loadText, measureOf, targetText } from './logging';
import type { ServerDay } from './week';

/**
 * The rules of planning, as pure functions: what the phone remembers of a day's job,
 * what the job's status makes of it, what the planning line, the timeline and the
 * review say. The screens draw these; the rules are tested here.
 */

/* ------------------------------------------------------ what the phone keeps */

/** A day's planning job, as the phone keeps it. */
export type PlanningEntry = {
  /** The idempotency key, written before the request: a request cut short is made again with it. */
  key: string;
  /** The server's job; absent until the request has been answered. */
  job?: string;
  startedAt: number;
  /** The result has been looked over (Got it), so its line is gone. */
  looked: boolean;
  /** The kind of week the user picked when starting it; kept so a request cut short is made again as it was. */
  phase?: Phase;
};

/** By `${week}:${day}`. */
export type PlanningEntries = Record<string, PlanningEntry>;

export const entryKey = (week: number, day: number) => `${week}:${day}`;

/** `workouter:planning` as read back: anything that isn't an entry is dropped. */
export function parseEntries(raw: unknown): PlanningEntries {
  if (!raw || typeof raw !== 'object') return {};
  const entries: PlanningEntries = {};
  for (const [k, v] of Object.entries(raw)) {
    const e = v as Partial<PlanningEntry> | null;
    if (!/^\d+:\d+$/.test(k) || !e || typeof e.key !== 'string' || typeof e.startedAt !== 'number') continue;
    entries[k] = {
      key: e.key,
      startedAt: e.startedAt,
      looked: e.looked === true,
      ...(typeof e.job === 'string' ? { job: e.job } : {}),
      ...(e.phase === 'build' || e.phase === 'ease' ? { phase: e.phase } : {}),
    };
  }
  return entries;
}

/** The days with an entry in `week` or after it, in the order they are drawn. */
export function entriesFrom(entries: PlanningEntries, week: number): { week: number; day: number }[] {
  return Object.keys(entries)
    .map((k) => {
      const [w, d] = k.split(':').map(Number);
      return { week: w, day: d };
    })
    .filter((e) => e.week >= week)
    .sort((a, b) => a.week - b.week || a.day - b.day);
}

/* ------------------------------------------------------------ what a job is */

export type JobOutcome =
  | { kind: 'running'; steps: JobStep[] }
  | { kind: 'ready'; steps: JobStep[] }
  | { kind: 'stopped'; steps: JobStep[]; text: string };

/**
 * Where a day's job stands. A job not read yet counts as running; a job the server
 * no longer knows (`gone`) as stopped, since nothing more will come of it.
 */
export function jobOutcomeOf(status: JobStatus | undefined, day: number, gone = false): JobOutcome {
  const steps = (status?.steps ?? []).filter((s) => s.day === day).sort((a, b) => a.n - b.n);
  if (gone) return { kind: 'stopped', steps, text: "The server no longer has this job. Planning this day again will start a new one." };
  if (!status || status.job.status === 'queued' || status.job.status === 'running') return { kind: 'running', steps };
  const d = status.days.find((x) => x.day === day);
  if (status.job.status === 'done' && d?.accepted) return { kind: 'ready', steps };
  const text = d?.reason?.text ?? status.job.reason?.text ?? d?.error ?? status.job.error ?? 'Planning stopped.';
  return { kind: 'stopped', steps, text };
}

/** The day's label as the agent wrote it, once a job has produced one. */
export function jobLabel(status: JobStatus | undefined, day: number): string | undefined {
  const plan = status?.days.find((d) => d.day === day)?.plan as { label?: unknown } | undefined;
  return typeof plan?.label === 'string' ? plan.label : undefined;
}

/* --------------------------------------------------------------- naming a day */

/**
 * A day as the planning screens call it: "Day 3 · Legs", or "Week 8 · Day 1 · Push"
 * when it isn't in the week on show.
 */
export function dayNames(week: number, day: number, shownWeek: number, label?: string) {
  const short = `${week === shownWeek ? '' : `Week ${week} · `}Day ${day}`;
  return { short, title: label ? `${short} · ${label}` : short };
}

/* ------------------------------------------------------------- planning line */

type Line = {
  head: string;
  text: string;
  /** Pulsing dot while it runs; a ring once it has ended. */
  live: boolean;
  /** Stopped is drawn in the changed colour. */
  stopped: boolean;
  opens: 'Planning' | 'Review';
};

export function planningLine(outcome: JobOutcome, names: { short: string; title: string }): Line {
  const latest = outcome.steps.at(-1);
  switch (outcome.kind) {
    case 'running':
      return {
        head: `${names.short} planning${latest ? ` · step ${outcome.steps.length}` : ''}`,
        text: latest?.text ?? 'Getting started…',
        live: true,
        stopped: false,
        opens: 'Planning',
      };
    case 'ready':
      return { head: `${names.title} is ready to look over`, text: 'Tap to see the plan.', live: false, stopped: false, opens: 'Review' };
    case 'stopped':
      return { head: `${names.short} planning stopped`, text: outcome.text, live: false, stopped: true, opens: 'Planning' };
  }
}

/**
 * Whether Week draws the day's line: while it runs, until a ready result is looked
 * over, and while a stop stands. A stop on a day the server has since planned is old news.
 */
export function lineShown(entry: PlanningEntry, outcome: JobOutcome, serverDay: ServerDay | undefined): boolean {
  if (outcome.kind === 'running') return true;
  if (outcome.kind === 'ready') return !entry.looked;
  return serverDay?.plan !== 'ready';
}

/* ------------------------------------------------------------- the timeline */

export type TimelineItem = {
  n: number;
  /** Elapsed since the job started: "0:42". Empty when the server gave no time. */
  time: string;
  text: string;
  /** The step being worked on, a finished one, the one that ended it well, or the one that stopped it. */
  kind: 'live' | 'done' | 'final' | 'failure';
};

/** When the job started, by the server's clock, which the steps are stamped with. */
export function jobStart(status: JobStatus | undefined): number | null {
  const at = status ? Date.parse(status.job.createdAt) : NaN;
  return Number.isNaN(at) ? null : at;
}

export function timeline(outcome: JobOutcome, start: number | null): TimelineItem[] {
  const last = outcome.steps.length - 1;
  const lastKind = { running: 'live', ready: 'final', stopped: 'failure' } as const;
  const items = outcome.steps.map((s, i): TimelineItem => {
    const at = Date.parse(s.at);
    return {
      n: s.n,
      time: start == null || Number.isNaN(at) ? '' : clockText(Math.max(0, Math.round((at - start) / 1000))),
      text: s.text,
      kind: i === last ? lastKind[outcome.kind] : 'done',
    };
  });
  // A job that stopped before it wrote a step still says why.
  return items.length === 0 && outcome.kind === 'stopped' ? [{ n: 1, time: '', text: outcome.text, kind: 'failure' }] : items;
}

/* ------------------------------------------------------------------ review */

/** Seconds a set takes to do, beside the rest after it. */
const SET_SECONDS = 40;

/**
 * About how long the day takes: each set's work and rest, a timed hold at its length,
 * cardio at its minutes. Rounded to 5 minutes, and never under 5.
 */
export function sessionMinutes(day: PlanDay): number {
  const seconds = day.exercises.reduce((total, ex) => {
    const unit = measureOf(ex, ex.implement ?? defaultImplementFor(ex.patternId)).repUnit;
    const amount = parseTargetReps(ex.targetReps) ?? 0;
    const work = unit === 's' ? amount : unit === 'min' ? amount * 60 : SET_SECONDS;
    return total + ex.targetSets * (work + ex.restSeconds);
  }, 0);
  return Math.max(5, Math.round(seconds / 60 / 5) * 5);
}

/** Under the title: "6 exercises · about 60 minutes". */
export const reviewSub = (day: PlanDay) =>
  `${day.exercises.length} ${day.exercises.length === 1 ? 'exercise' : 'exercises'} · about ${sessionMinutes(day)} minutes`;

export type ReviewRow = {
  patternId: string;
  name: string;
  /** "3 × 10–12 · rest 120 s". */
  sub: string;
  note: string;
  /** The planned load and its unit; null when the exercise has no weight. */
  load: { value: string; unit: string } | null;
};

export function reviewRow(exercise: PlanExercise): ReviewRow {
  const implement = exercise.implement ?? defaultImplementFor(exercise.patternId);
  const measure = measureOf(exercise, implement);
  return {
    patternId: exercise.patternId,
    name: getPattern(exercise.patternId)?.name ?? exercise.patternId,
    sub: exercise.restSeconds > 0 ? `${targetText(exercise)} · rest ${exercise.restSeconds} s` : targetText(exercise),
    note: exercise.notes,
    load: measure.weighted ? { value: loadText(exercise.targetWeightKg), unit: equipmentCopy(implement, measure).unit } : null,
  };
}
