"use client";

import { useEffect, useState } from "react";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import {
  computeRunningElapsedSeconds,
  formatElapsedMinutes,
} from "@/lib/kimai/elapsed";

export function ActiveTimerBanner() {
  const { activeTimer } = useKimaiTimer();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!activeTimer) {
      return;
    }

    setNow(Date.now());
    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [activeTimer]);

  if (!activeTimer) {
    return null;
  }

  const elapsed = formatElapsedMinutes(
    now === null
      ? activeTimer.elapsedSeconds
      : computeRunningElapsedSeconds(
          activeTimer.elapsedSeconds,
          new Date(activeTimer.elapsedComputedAt),
          new Date(now),
        ),
  );

  return (
    <div
      className="border-t border-border bg-muted/30"
      data-testid="active-timer-banner"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 sm:px-6">
        <span className="shrink-0 rounded-[var(--radius)] bg-secondary px-2 py-0.5 text-xs font-medium text-teal-400">
          Kimai
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-foreground">
          {activeTimer.label}
        </span>
        <time
          className="shrink-0 font-mono text-sm tabular-nums text-teal-400"
          dateTime={`PT${activeTimer.elapsedSeconds}S`}
          suppressHydrationWarning
        >
          {elapsed}
        </time>
      </div>
    </div>
  );
}
