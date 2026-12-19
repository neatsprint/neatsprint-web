import { afterEach, describe, expect, it, vi } from "vitest";

import {
  formatDate,
  formatDateTime,
  formatTime,
  formatWeekRange,
  formatWeekday,
  isToday,
  isoDayInTimeZone,
  parseDay,
  resolveTimeZone,
  shiftIsoDay,
} from "./dates";

afterEach(() => {
  vi.useRealTimers();
});

describe("dates", () => {
  it("parses a calendar day without timezone drift", () => {
    expect(parseDay("2026-12-07").getDate()).toBe(7);
    expect(formatWeekday("2026-12-07")).toBe("Mon 7 Dec");
  });

  it("formats a long date", () => {
    expect(formatDate(new Date(2026, 10, 21))).toBe("21 Nov 2026");
  });

  it("uses relative labels inside the last week", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0));
    expect(formatDate(new Date(2026, 11, 7, 9, 0, 0), { relative: true })).toBe("Today");
    expect(formatDate(new Date(2026, 11, 6, 9, 0, 0), { relative: true })).toBe("Yesterday");
    expect(formatDate(new Date(2026, 11, 4, 9, 0, 0), { relative: true })).toBe("Fri 4 Dec");
    expect(formatDate(new Date(2026, 10, 21, 9, 0, 0), { relative: true })).toBe("21 Nov 2026");
  });

  it("collapses the repeated month and year in week ranges", () => {
    expect(formatWeekRange("2026-12-07", "2026-12-13")).toBe("7 – 13 Dec 2026");
    expect(formatWeekRange("2026-11-30", "2026-12-06")).toBe("30 Nov – 6 Dec 2026");
    expect(formatWeekRange("2026-12-28", "2027-01-03")).toBe("28 Dec 2026 – 3 Jan 2027");
  });

  it("formats 24-hour times and combined date-times", () => {
    const value = new Date(2026, 11, 7, 14, 32);
    expect(formatTime(value)).toBe("14:32");
    expect(formatDateTime(value)).toBe("7 Dec 2026 · 14:32");
  });

  it("detects today", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 12));
    expect(isToday("2026-12-07")).toBe(true);
    expect(isToday("2026-12-08")).toBe(false);
  });

  it("formats timestamps in the tenant timezone on the server", () => {
    const value = "2026-12-19T14:32:09Z";
    expect(formatDateTime(value, { timeZone: "Asia/Colombo" })).toBe(
      "19 Dec 2026 · 20:02",
    );
    expect(formatDateTime(value, { timeZone: "UTC" })).toBe("19 Dec 2026 · 14:32");
    expect(formatTime("2026-12-19T20:00:00Z", { timeZone: "Asia/Colombo" })).toBe("01:30");
  });

  it("resolves calendar days in the tenant timezone", () => {
    expect(isoDayInTimeZone(new Date("2026-12-19T20:00:00Z"), "Asia/Colombo")).toBe(
      "2026-12-20",
    );
    expect(shiftIsoDay("2026-12-20", -6)).toBe("2026-12-14");
    expect(resolveTimeZone("Asia/Colombo")).toBe("Asia/Colombo");
    expect(resolveTimeZone("Not/AZone")).toBe("UTC");
    expect(resolveTimeZone("")).toBe("UTC");
  });
});
