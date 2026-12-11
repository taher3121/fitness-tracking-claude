import { todayIn } from "../lib/dates.js";
import { createMembershipRepo } from "../modules/memberships/repo.js";

/**
 * Marks memberships whose end date has passed as expired, using each gym's own "today"
 * (gyms_meta.timezone). Idempotent: safe to run as often as needed. Returns how many changed.
 */
export async function expireMemberships(db, now = new Date()) {
  const metas = await db
    .collection("gyms_meta")
    .find({}, { projection: { gymId: 1, timezone: 1 } })
    .toArray();

  const gymsByTimezone = new Map();
  for (const { gymId, timezone = "UTC" } of metas) {
    if (!gymsByTimezone.has(timezone)) gymsByTimezone.set(timezone, []);
    gymsByTimezone.get(timezone).push(gymId);
  }

  const memberships = createMembershipRepo(db);
  let expired = 0;
  for (const [timezone, gymIds] of gymsByTimezone) {
    expired += await memberships.expire(gymIds, todayIn(timezone, now), now);
  }
  return expired;
}
