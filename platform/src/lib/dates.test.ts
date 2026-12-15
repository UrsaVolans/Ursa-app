import { describe, expect, test } from "bun:test";
import {
  addDays,
  clockTime,
  timeOf,
  dayOf,
  diffDays,
  isDay,
  monthOf,
  today,
  weekday,
  weekStart,
} from "./dates";

describe("new day starts at 04:00 Finland time", () => {
  test("winter (UTC+2): 03:59 is yesterday, 04:00 is today", () => {
    expect(dayOf("2026-12-06T01:59:59Z")).toBe("2026-12-05");
    expect(dayOf("2026-12-06T02:00:00Z")).toBe("2026-12-06");
  });
  test("summer (UTC+3): 03:59 is yesterday, 04:00 is today", () => {
    expect(dayOf("2026-07-01T00:59:00Z")).toBe("2026-06-30");
    expect(dayOf("2026-07-01T01:00:00Z")).toBe("2026-07-01");
  });
  test("midnight and late evening belong to the same day", () => {
    expect(dayOf("2026-12-05T22:00:00Z")).toBe("2026-12-05"); // 00:00
    expect(dayOf("2026-12-06T21:59:00Z")).toBe("2026-12-06"); // 23:59
  });
  test("spring DST (2026-03-29): rollover at 04:00 local wall clock", () => {
    expect(dayOf("2026-03-29T00:59:00Z")).toBe("2026-03-28"); // 02:59 EET, jumps to 04:00 EEST
    expect(dayOf("2026-03-29T01:00:00Z")).toBe("2026-03-29"); // 04:00 EEST
  });
  test("autumn DST (2026-10-25): repeated 03:xx is still yesterday", () => {
    expect(dayOf("2026-10-25T00:30:00Z")).toBe("2026-10-24"); // 03:30 EEST
    expect(dayOf("2026-10-25T01:30:00Z")).toBe("2026-10-24"); // 03:30 EET
    expect(dayOf("2026-10-25T02:00:00Z")).toBe("2026-10-25"); // 04:00 EET
  });
  test("independent of host timezone: accepts Date, timestamp, and ISO string", () => {
    const t = Date.UTC(2026, 11, 6, 2);
    expect(dayOf(new Date(t))).toBe("2026-12-06");
    expect(dayOf(t)).toBe("2026-12-06");
    expect(today(t)).toBe("2026-12-06");
  });
  test("invalid date throws", () => {
    expect(() => dayOf("вчера")).toThrow();
  });
});

describe("day arithmetic", () => {
  test("addDays across month, year, and Feb 29", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30"); // across DST transition
  });
  test("diffDays", () => {
    expect(diffDays("2026-12-06", "2026-12-09")).toBe(3);
    expect(diffDays("2026-12-06", "2026-11-25")).toBe(-11);
    expect(diffDays("2026-10-24", "2026-10-26")).toBe(2);
  });
  test("Monday–Sunday weekday indices", () => {
    expect(weekday("2026-12-07")).toBe(0); // Monday
    expect(weekday("2026-12-06")).toBe(6); // Sunday
    expect(weekStart("2026-12-06")).toBe("2026-11-30");
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
  });
  test("monthOf and isDay", () => {
    expect(monthOf("2026-11-27")).toBe("2026-11");
    expect(isDay("2026-02-28")).toBe(true);
    expect(isDay("2026-02-29")).toBe(false);
    expect(isDay("2026-2-1")).toBe(false);
    expect(isDay(20261206)).toBe(false);
    expect(() => addDays("2026-13-01", 1)).toThrow();
  });
});

describe("Finland wall clock time (#48)", () => {
  test("winter UTC+2, summer UTC+3; zero-padded hours and minutes", () => {
    expect(clockTime(Date.UTC(2026, 11, 6, 12, 32))).toBe("14:32");
    expect(clockTime(Date.UTC(2026, 6, 1, 6, 5))).toBe("09:05");
  });
  test("after midnight formats as 00:xx rather than 24:xx", () => {
    expect(clockTime(new Date("2026-12-05T22:07:00Z"))).toBe("00:07");
  });
});

describe("record timestamp for sorting", () => {
  test("Date and ISO string yield the same number", () => {
    const iso = "2026-12-14T10:00:00.000Z";
    expect(timeOf(new Date(iso))).toBe(timeOf(iso));
  });
  test("Monday sorts after Saturday numerically, not lexicographically by weekday name", () => {
    const sat = new Date("2026-12-12T10:00:00Z");
    const mon = new Date("2026-12-14T10:00:00Z");
    expect(timeOf(mon) > timeOf(sat)).toBe(true);
    expect(String(mon).localeCompare(String(sat)) < 0).toBe(true); // bug if compared as strings: "Mon" < "Sat"
  });
  test("empty and invalid values return 0", () => {
    expect(timeOf(null)).toBe(0);
    expect(timeOf(undefined)).toBe(0);
    expect(timeOf("")).toBe(0);
    expect(timeOf("не дата")).toBe(0);
  });
});
