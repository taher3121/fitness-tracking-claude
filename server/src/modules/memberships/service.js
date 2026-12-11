import { addDays, diffDays, maxDay } from "../../lib/dates.js";

/**
 * Membership date math (pure functions, all values are days from lib/dates.js).
 * startDate and endDate are both INCLUSIVE: a 30-day plan starting Mar 1 ends Mar 30.
 */

export const endDateFor = (startDate, durationDays) => addDays(startDate, durationDays - 1);

/**
 * A renewal starts the day after the current end, or today if that end has passed.
 * Renewing early never loses days; renewing late never back-dates.
 */
export const renewalStart = (currentEnd, today) => maxDay(addDays(currentEnd, 1), today);

/** Days a freeze lasted: frozen on `from`, unfrozen on `to`. Same-day unfreeze = 0. */
export const frozenDays = (from, to) => Math.max(0, diffDays(from, to));

/**
 * The status shown to users, from the stored state and today's date.
 * Stored status is one of active | frozen | canceled | expired (the daily job flips
 * active → expired); "scheduled" (starts in the future) is only ever computed.
 */
export function statusOn(m, today) {
  if (m.status === "canceled" || m.status === "frozen") return m.status;
  if (today < m.startDate) return "scheduled";
  if (today > m.endDate) return "expired";
  return "active";
}
