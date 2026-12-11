import { describe, expect, it } from "vitest";
import { addDays, diffDays, formatDay, parseDay, startOfDayIn, todayIn } from "../src/lib/dates.js";
import {
  endDateFor,
  frozenDays,
  renewalStart,
  statusOn,
} from "../src/modules/memberships/service.js";

const d = parseDay;

describe("day helpers", () => {
  it("parses and formats calendar days", () => {
    expect(formatDay(d("2026-02-28"))).toBe("2026-02-28");
    expect(formatDay(addDays(d("2026-02-28"), 1))).toBe("2026-03-01");
    expect(formatDay(addDays(d("2028-02-28"), 1))).toBe("2028-02-29"); // leap year
    expect(diffDays(d("2026-01-01"), d("2026-03-01"))).toBe(59);
    expect(() => d("2026-02-30")).toThrow();
    expect(() => d("01/02/2026")).toThrow();
  });

  it("gives today's date in the gym's timezone", () => {
    const now = new Date("2026-03-10T20:00:00Z");
    expect(formatDay(todayIn("UTC", now))).toBe("2026-03-10");
    expect(formatDay(todayIn("Asia/Dhaka", now))).toBe("2026-03-11"); // UTC+6
    expect(formatDay(todayIn("America/Los_Angeles", now))).toBe("2026-03-10");
    expect(formatDay(todayIn("Not/AZone", now))).toBe("2026-03-10"); // falls back to UTC
  });

  it("finds the instant a local day starts, across DST changes", () => {
    const iso = (day, tz) => startOfDayIn(d(day), tz).toISOString();
    expect(iso("2026-03-11", "UTC")).toBe("2026-03-11T00:00:00.000Z");
    expect(iso("2026-03-11", "Asia/Dhaka")).toBe("2026-03-10T18:00:00.000Z"); // UTC+6
    expect(iso("2026-03-08", "America/New_York")).toBe("2026-03-08T05:00:00.000Z"); // EST, DST day
    expect(iso("2026-03-09", "America/New_York")).toBe("2026-03-09T04:00:00.000Z"); // EDT
    expect(iso("2026-03-11", "Not/AZone")).toBe("2026-03-11T00:00:00.000Z");
  });
});

describe("membership date math", () => {
  it("end date is inclusive: a 30-day plan from Mar 1 ends Mar 30", () => {
    expect(formatDay(endDateFor(d("2026-03-01"), 30))).toBe("2026-03-30");
    expect(formatDay(endDateFor(d("2026-03-01"), 1))).toBe("2026-03-01");
    expect(formatDay(endDateFor(d("2026-01-31"), 365))).toBe("2027-01-30");
  });

  it("renewing early starts the day after the current end (no days lost)", () => {
    expect(formatDay(renewalStart(d("2026-03-30"), d("2026-03-20")))).toBe("2026-03-31");
  });

  it("renewing on the last day starts the next day", () => {
    expect(formatDay(renewalStart(d("2026-03-30"), d("2026-03-30")))).toBe("2026-03-31");
  });

  it("renewing late starts today (never back-dated)", () => {
    expect(formatDay(renewalStart(d("2026-03-30"), d("2026-04-12")))).toBe("2026-04-12");
    expect(formatDay(renewalStart(d("2026-03-30"), d("2026-03-31")))).toBe("2026-03-31");
  });

  it("counts frozen days; unfreezing the same day adds nothing", () => {
    expect(frozenDays(d("2026-03-10"), d("2026-03-17"))).toBe(7);
    expect(frozenDays(d("2026-03-10"), d("2026-03-10"))).toBe(0);
  });

  it("freeze then unfreeze moves the end by the frozen days", () => {
    const end = endDateFor(d("2026-03-01"), 30); // Mar 30
    const days = frozenDays(d("2026-03-10"), d("2026-03-24")); // 14
    expect(formatDay(addDays(end, days))).toBe("2026-04-13");
  });

  it("computes status from stored state and today", () => {
    const m = { status: "active", startDate: d("2026-03-01"), endDate: d("2026-03-30") };
    expect(statusOn(m, d("2026-02-28"))).toBe("scheduled");
    expect(statusOn(m, d("2026-03-01"))).toBe("active");
    expect(statusOn(m, d("2026-03-30"))).toBe("active");
    expect(statusOn(m, d("2026-03-31"))).toBe("expired");
    expect(statusOn({ ...m, status: "expired" }, d("2026-03-31"))).toBe("expired");
    expect(statusOn({ ...m, status: "frozen" }, d("2026-05-01"))).toBe("frozen");
    expect(statusOn({ ...m, status: "canceled" }, d("2026-03-15"))).toBe("canceled");
  });
});
