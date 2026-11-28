import { describe, expect, it } from "vitest";
import {
  isIsoDate,
  isoWeekday,
  isValidTimeZone,
  localDate,
  localNoonUtc,
  timeZoneOffsetMinutes,
} from "./time";

const CBA = "America/Argentina/Cordoba";

describe("localDate", () => {
  it("late-night UTC is still the previous day in Córdoba (UTC-3)", () => {
    expect(localDate(new Date("2026-11-28T02:30:00Z"), CBA)).toBe("2026-11-27");
    expect(localDate(new Date("2026-11-28T03:00:00Z"), CBA)).toBe("2026-11-28");
  });

  it("is ahead in Madrid", () => {
    expect(localDate(new Date("2026-11-28T23:30:00Z"), "Europe/Madrid")).toBe("2026-11-29");
  });
});

describe("isoWeekday", () => {
  it("Monday = 1, Sunday = 7", () => {
    expect(isoWeekday("2026-11-23")).toBe(1);
    expect(isoWeekday("2026-11-28")).toBe(6);
    expect(isoWeekday("2026-11-29")).toBe(7);
  });
});

describe("offsets and local noon", () => {
  it("Córdoba is UTC-3 year round", () => {
    expect(timeZoneOffsetMinutes(new Date("2026-01-15T12:00:00Z"), CBA)).toBe(-180);
    expect(timeZoneOffsetMinutes(new Date("2026-07-15T12:00:00Z"), CBA)).toBe(-180);
  });

  it("handles daylight saving (Madrid winter +1, summer +2)", () => {
    expect(timeZoneOffsetMinutes(new Date("2026-01-15T12:00:00Z"), "Europe/Madrid")).toBe(60);
    expect(timeZoneOffsetMinutes(new Date("2026-07-15T12:00:00Z"), "Europe/Madrid")).toBe(120);
  });

  it("localNoonUtc", () => {
    expect(localNoonUtc("2026-11-28", CBA).toISOString()).toBe("2026-11-28T15:00:00.000Z");
    expect(localNoonUtc("2026-07-15", "Europe/Madrid").toISOString()).toBe(
      "2026-07-15T10:00:00.000Z",
    );
  });
});

describe("validation", () => {
  it("isValidTimeZone", () => {
    expect(isValidTimeZone(CBA)).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });

  it("isIsoDate rejects impossible dates", () => {
    expect(isIsoDate("2026-11-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("28/11/2026")).toBe(false);
  });
});
