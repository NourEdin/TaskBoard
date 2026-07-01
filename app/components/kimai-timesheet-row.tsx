"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { TimerControlButton } from "@/app/components/timer-control-button";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import { buildKimaiTimesheetUiUrl } from "@/lib/kimai/config";
import {
  computeRunningElapsedSeconds,
  formatElapsedMinutes,
  formatKimaiStoredDateTime,
} from "@/lib/kimai/elapsed";
import { getTimerActiveRowClass } from "@/lib/kimai/timer-row";
import type { KimaiTimesheetRow } from "@/lib/kimai-list-query";

type KimaiTimesheetRowProps = {
  row: KimaiTimesheetRow;
  kimaiBaseUrl: string;
};

function useClientFormattedDateTime(iso: string): string | null {
  return useSyncExternalStore(
    () => () => {},
    () => formatKimaiStoredDateTime(iso),
    () => null,
  );
}

function ClientLocalDateTime({ iso }: { iso: string }) {
  const label = useClientFormattedDateTime(iso);

  return (
    <time dateTime={iso} suppressHydrationWarning>
      {label ?? "\u00a0"}
    </time>
  );
}

export function KimaiTimesheetRowComponent({
  row,
  kimaiBaseUrl,
}: KimaiTimesheetRowProps) {
  const { hasKimaiToken = false, activeTimer = null } = useKimaiTimer();
  const activeTimesheetId = activeTimer?.timesheetId;
  const isActive = activeTimesheetId === row.id;
  const showsAsRunning = isActive;
  const kimaiUrl = buildKimaiTimesheetUiUrl(kimaiBaseUrl, row.id);
  const [now, setNow] = useState<number | null>(null);
  const [durationAnchor, setDurationAnchor] = useState(() => ({
    baseSeconds: row.durationSeconds,
    anchoredAt: Date.now(),
  }));

  useEffect(() => {
    if (!showsAsRunning) {
      return;
    }

    setDurationAnchor({
      baseSeconds: row.durationSeconds,
      anchoredAt: Date.now(),
    });
    setNow(Date.now());
    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [showsAsRunning, row.id, row.durationSeconds]);

  const runningElapsed =
    isActive && activeTimer
      ? now === null
        ? activeTimer.elapsedSeconds
        : computeRunningElapsedSeconds(
            activeTimer.elapsedSeconds,
            new Date(activeTimer.elapsedComputedAt),
            new Date(now),
          )
      : now === null
        ? durationAnchor.baseSeconds
        : computeRunningElapsedSeconds(
            durationAnchor.baseSeconds,
            new Date(durationAnchor.anchoredAt),
            new Date(now),
          );

  const durationLabel = formatElapsedMinutes(
    showsAsRunning ? runningElapsed : row.durationSeconds,
  );

  return (
    <li
      className={`border-b border-border last:border-b-0 ${getTimerActiveRowClass(isActive)}`}
      data-testid={`kimai-timesheet-row-${row.id}`}
    >
      <div className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-muted/50">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span className="shrink-0 rounded-[var(--radius)] bg-secondary px-2 py-0.5 text-xs font-medium text-teal-400">
            Kimai
          </span>
          <a
            href={kimaiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 flex-1 break-words text-sm text-foreground hover:underline"
          >
            {row.description}
          </a>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="min-w-0 break-words">
            {row.projectName} · {row.activityName}
          </span>
          <ClientLocalDateTime iso={row.begin} />
          {row.end ? <ClientLocalDateTime iso={row.end} /> : null}
          <span className={showsAsRunning ? "font-medium text-teal-400" : ""}>
            {showsAsRunning ? "Running" : durationLabel}
            {showsAsRunning ? ` (${durationLabel})` : null}
          </span>
          <TimerControlButton
            mode="timesheet"
            timesheetId={row.id}
            hasKimaiToken={hasKimaiToken}
            isActive={isActive}
            activeTimesheetId={activeTimesheetId}
          />
        </div>
      </div>
    </li>
  );
}
