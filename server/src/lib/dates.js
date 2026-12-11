/**
 * Calendar-day helpers. A "day" is a Date at 00:00:00.000 UTC that stands for a calendar
 * date (no time of day, no timezone). Memberships are stored and compared as days.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

/** "2026-03-01" → day. Throws on anything else. */
export function parseDay(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Invalid day: ${s}`);
  const d = new Date(`${s}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
    throw new Error(`Invalid day: ${s}`);
  }
  return d;
}

/** day → "2026-03-01". */
export const formatDay = (d) => d.toISOString().slice(0, 10);

export const addDays = (d, n) => new Date(d.getTime() + n * DAY_MS);

/** Whole days from a to b (b − a). */
export const diffDays = (a, b) => Math.round((b.getTime() - a.getTime()) / DAY_MS);

export const maxDay = (a, b) => (a.getTime() >= b.getTime() ? a : b);

/** Today's calendar date in an IANA timezone (the gym's), as a day. */
export function todayIn(timeZone = "UTC", now = new Date()) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
  } catch {
    return todayIn("UTC", now); // unknown timezone: fall back to UTC
  }
  const get = (type) => parts.find((p) => p.type === type).value;
  return parseDay(`${get("year")}-${get("month")}-${get("day")}`);
}
