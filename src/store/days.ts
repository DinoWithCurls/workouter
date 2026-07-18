import { Plan } from '@/schema';
import { isDayComplete, WeekDraft } from '@/store/log';

/**
 * Which day the This Week tab should open to: the first day this week that
 * isn't done yet. Positional, not calendar-based — the Coach decides the day
 * count and what each day is, the Tracker just tracks completion against it.
 * If every day is already complete, land on the last one so there's still
 * something to review or edit.
 */
export function initialDayNumber(plan: Plan, draft: WeekDraft): number {
  const sorted = [...plan.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const next = sorted.find((d) => !isDayComplete(plan, draft, d.dayNumber));
  return (next ?? sorted[sorted.length - 1]).dayNumber;
}
