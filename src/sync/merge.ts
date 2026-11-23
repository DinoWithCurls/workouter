import { DayLog, LogEntry } from '@/api/schema';

/**
 * The day to send when the server's copy changed since this phone last saw it
 * (a 412, or a 428 because the server has a day this phone never read).
 *
 * Nothing logged is lost on either side. This phone's entries win for the slots
 * it logged: they are what happened in front of it. A planned slot only the
 * server has is kept. An off-plan entry the server has and this phone does not
 * (same movement, same sets) is kept too. Day-level fields are this phone's,
 * falling back to the server's where this phone has none.
 */
export function mergeDay(local: DayLog, server: DayLog | null): DayLog {
  if (!server) return local;

  const localSlots = new Set(local.entries.flatMap((e) => (e.slotId ? [e.slotId] : [])));
  const offPlanKey = (e: LogEntry) => `${e.patternId}|${JSON.stringify(e.sets)}`;
  const localOffPlan = new Set(local.entries.filter((e) => !e.slotId).map(offPlanKey));

  const serverOnly = server.entries.filter((e) =>
    e.slotId ? !localSlots.has(e.slotId) : !localOffPlan.has(offPlanKey(e)),
  );

  return {
    day: local.day,
    loggedAt: local.loggedAt ?? server.loggedAt,
    bodyweightKg: local.bodyweightKg ?? server.bodyweightKg,
    notes: local.notes ?? server.notes,
    entries: [...local.entries, ...serverOnly],
  };
}
