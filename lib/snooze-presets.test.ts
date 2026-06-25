import { describe, expect, it } from "vitest";
import { computeSnoozeUntil, isSnoozePreset } from "@/lib/snooze-presets";

describe("isSnoozePreset", () => {
  it("accepts known presets", () => {
    expect(isSnoozePreset("eod")).toBe(true);
    expect(isSnoozePreset("tomorrow")).toBe(true);
    expect(isSnoozePreset("next_week")).toBe(true);
    expect(isSnoozePreset("later")).toBe(false);
  });
});

describe("computeSnoozeUntil", () => {
  const now = new Date("2026-06-25T15:30:00.000Z");
  const newYorkOffset = 240;

  it("snoozes until end of the local calendar day", () => {
    expect(
      computeSnoozeUntil("eod", newYorkOffset, now).toISOString(),
    ).toBe("2026-06-26T03:59:59.999Z");
  });

  it("snoozes until the start of tomorrow in local time", () => {
    expect(
      computeSnoozeUntil("tomorrow", newYorkOffset, now).toISOString(),
    ).toBe("2026-06-26T04:00:00.000Z");
  });

  it("snoozes until the same weekday next week in local time", () => {
    expect(
      computeSnoozeUntil("next_week", newYorkOffset, now).toISOString(),
    ).toBe("2026-07-02T04:00:00.000Z");
  });
});
