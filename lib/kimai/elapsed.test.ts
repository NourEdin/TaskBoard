import { describe, expect, it } from "vitest";
import { computeElapsedSeconds, computeRunningElapsedSeconds, formatElapsedMinutes, formatKimaiStoredDateTime, resolveRunningElapsedSeconds } from "@/lib/kimai/elapsed";

describe("computeElapsedSeconds", () => {
  it("returns whole seconds between begin and now", () => {
    const now = new Date("2026-06-25T12:00:30.500Z");
    const begin = "2026-06-25T12:00:00.000Z";
    expect(computeElapsedSeconds(begin, now)).toBe(30);
  });

  it("never returns negative elapsed time", () => {
    const now = new Date("2026-06-25T12:00:00.000Z");
    const begin = "2026-06-25T12:00:30.000Z";
    expect(computeElapsedSeconds(begin, now)).toBe(0);
  });

  it("returns zero for invalid begin timestamps", () => {
    expect(computeElapsedSeconds("not-a-date")).toBe(0);
  });
});

describe("computeRunningElapsedSeconds", () => {
  it("ticks forward from a duration snapshot", () => {
    const computedAt = new Date("2026-06-25T12:00:00.000Z");
    const now = new Date("2026-06-25T12:00:12.000Z");
    expect(computeRunningElapsedSeconds(30, computedAt, now)).toBe(42);
  });

  it("never returns negative elapsed time", () => {
    const computedAt = new Date("2026-06-25T12:00:30.000Z");
    const now = new Date("2026-06-25T12:00:00.000Z");
    expect(computeRunningElapsedSeconds(10, computedAt, now)).toBe(10);
  });
});

describe("resolveRunningElapsedSeconds", () => {
  it("uses Kimai duration when positive", () => {
    const now = new Date("2026-06-25T12:00:30.000Z");
    expect(
      resolveRunningElapsedSeconds(
        { begin: "2026-06-25T12:00:00.000Z", duration: 20 },
        now,
      ),
    ).toBe(20);
  });

  it("falls back to begin when duration is zero", () => {
    const now = new Date("2026-06-25T12:00:30.000Z");
    expect(
      resolveRunningElapsedSeconds(
        { begin: "2026-06-25T12:00:00.000Z", duration: 0 },
        now,
      ),
    ).toBe(30);
  });
});

describe("formatElapsedMinutes", () => {
  it("formats stored durations as HH:MM without seconds", () => {
    expect(formatElapsedMinutes(0)).toBe("00:00");
    expect(formatElapsedMinutes(65)).toBe("00:01");
    expect(formatElapsedMinutes(125)).toBe("00:02");
    expect(formatElapsedMinutes(3661)).toBe("01:01");
    expect(formatElapsedMinutes(5400)).toBe("01:30");
  });
});

describe("formatKimaiStoredDateTime", () => {
  it("returns iso unchanged for invalid timestamps", () => {
    expect(formatKimaiStoredDateTime("not-a-date")).toBe("not-a-date");
  });

  it("formats begin/end without seconds", () => {
    const formatted = formatKimaiStoredDateTime("2026-06-25T15:30:45+0200");
    expect(formatted).not.toMatch(/:45/);
    expect(formatted).toMatch(/30/);
  });
});
