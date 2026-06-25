export type SnoozePreset = "eod" | "tomorrow" | "next_week";

const SNOOZE_PRESETS: SnoozePreset[] = ["eod", "tomorrow", "next_week"];

export function isSnoozePreset(value: string): value is SnoozePreset {
  return SNOOZE_PRESETS.includes(value as SnoozePreset);
}

function localDateParts(date: Date, timezoneOffsetMinutes: number) {
  const localTime = new Date(date.getTime() - timezoneOffsetMinutes * 60_000);
  return {
    year: localTime.getUTCFullYear(),
    month: localTime.getUTCMonth(),
    day: localTime.getUTCDate(),
  };
}

function localInstantUtc(
  year: number,
  month: number,
  day: number,
  timezoneOffsetMinutes: number,
): Date {
  return new Date(
    Date.UTC(year, month, day, 0, 0, 0, 0) + timezoneOffsetMinutes * 60_000,
  );
}

export function computeSnoozeUntil(
  preset: SnoozePreset,
  timezoneOffsetMinutes: number,
  now: Date = new Date(),
): Date {
  const { year, month, day } = localDateParts(now, timezoneOffsetMinutes);

  switch (preset) {
    case "eod": {
      const tomorrowStart = localInstantUtc(
        year,
        month,
        day + 1,
        timezoneOffsetMinutes,
      );
      return new Date(tomorrowStart.getTime() - 1);
    }
    case "tomorrow":
      return localInstantUtc(year, month, day + 1, timezoneOffsetMinutes);
    case "next_week":
      return localInstantUtc(year, month, day + 7, timezoneOffsetMinutes);
  }
}
