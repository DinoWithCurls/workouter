import { Plan } from '@/schema';
import { isDayComplete, WeekDraft } from '@/store/log';

/**
 * Which day the This Week tab opens to: the first day not yet done. Positional, not
 * calendar-based: the plan decides the day count and what each day is. If every day
 * is complete, the last one, so there is still something to review.
 */
export function initialDayNumber(plan: Plan, draft: WeekDraft): number {
  const sorted = [...plan.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const next = sorted.find((d) => !isDayComplete(plan, draft, d.dayNumber));
  return (next ?? sorted[sorted.length - 1]).dayNumber;
}
