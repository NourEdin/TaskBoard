/** Elapsed whole seconds from an ISO begin timestamp to now (or a fixed instant). */
export function computeElapsedSeconds(
  begin: string,
  now: Date = new Date(),
): number {
  const beginMs = Date.parse(begin);
  if (!Number.isFinite(beginMs)) {
    return 0;
  }
  const elapsedMs = now.getTime() - beginMs;
  return Math.max(0, Math.floor(elapsedMs / 1000));
}

/**
 * Elapsed seconds for a running Kimai entry, ticking forward from a server snapshot.
 * Kimai's `begin` can be minute-precision; `duration` is the authoritative base.
 */
export function computeRunningElapsedSeconds(
  durationSeconds: number,
  computedAt: Date,
  now: Date = new Date(),
): number {
  const deltaMs = now.getTime() - computedAt.getTime();
  const deltaSeconds = Number.isFinite(deltaMs)
    ? Math.max(0, Math.floor(deltaMs / 1000))
    : 0;
  return Math.max(0, Math.floor(durationSeconds)) + deltaSeconds;
}

/**
 * Elapsed seconds for a running Kimai entry from API data.
 * Kimai often returns duration 0 while running; fall back to begin then.
 */
export function resolveRunningElapsedSeconds(
  timesheet: { begin: string; duration: number },
  now: Date = new Date(),
): number {
  const duration = Math.max(0, Math.floor(timesheet.duration));
  if (duration > 0) {
    return duration;
  }
  return computeElapsedSeconds(timesheet.begin, now);
}

/** Format seconds as HH:MM for Kimai timesheet display (minute precision). */
export function formatElapsedMinutes(seconds: number): string {
  const wholeMinutes = Math.floor(Math.max(0, Math.floor(seconds)) / 60);
  const hours = Math.floor(wholeMinutes / 60);
  const minutes = wholeMinutes % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}`;
}

/** Format an ISO timestamp for stored Kimai begin/end fields (minute precision). */
export function formatKimaiStoredDateTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) {
    return iso;
  }

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
