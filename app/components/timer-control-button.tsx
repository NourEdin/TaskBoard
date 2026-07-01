"use client";

import { useState, useTransition } from "react";
import {
  restartTimesheetAction,
  startTimerAction,
  stopTimerAction,
} from "@/app/actions/timer";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import { TIMER_MAPPING_REQUIRED_ERROR } from "@/lib/kimai/timer-task";
import type { TimerTaskRef } from "@/lib/kimai/types";

const iconButtonClassName =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius)] text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50";

type TimerControlButtonProps = {
  hasKimaiToken: boolean;
  isActive?: boolean;
  activeTimesheetId?: number;
  onStartWithoutMapping?: (task: TimerTaskRef) => void;
} & (
  | {
      mode?: "task";
      task: TimerTaskRef;
      timesheetId?: never;
    }
  | {
      mode: "timesheet";
      timesheetId: number;
      task?: never;
    }
);

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M8 5.14v13.72a1 1 0 001.5.86l11.04-6.86a1 1 0 000-1.72L9.5 4.28A1 1 0 008 5.14z" />
    </svg>
  );
}

function StopIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M6 6h12v12H6z" />
    </svg>
  );
}

export function TimerControlButton(props: TimerControlButtonProps) {
  const {
    hasKimaiToken,
    isActive = false,
    activeTimesheetId,
    onStartWithoutMapping,
  } = props;
  const { applyTimerResult } = useKimaiTimer();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const disabled = !hasKimaiToken || isPending;
  const isTimesheetMode = props.mode === "timesheet";
  const label = isTimesheetMode
    ? "timesheet entry"
    : props.task.label.trim() || "task";
  const tooltip = !hasKimaiToken
    ? "Connect Kimai in Integrations"
    : isActive
      ? `Stop timer for ${label}`
      : isTimesheetMode
        ? "Restart this timesheet entry"
        : `Start timer for ${label}`;

  function handleClick() {
    setError(null);

    startTransition(async () => {
      if (isActive) {
        const stopId =
          activeTimesheetId ??
          (isTimesheetMode ? props.timesheetId : undefined);
        const result = await stopTimerAction(
          stopId !== undefined ? { timesheetId: stopId } : {},
        );
        applyTimerResult(result);
        if (!result.ok) {
          setError(result.error);
        }
        return;
      }

      if (isTimesheetMode) {
        const result = await restartTimesheetAction({
          timesheetId: props.timesheetId,
        });
        applyTimerResult(result);
        if (!result.ok) {
          setError(result.error);
        }
        return;
      }

      const result = await startTimerAction({ task: props.task });
      applyTimerResult(result);
      if (!result.ok) {
        if (result.error === TIMER_MAPPING_REQUIRED_ERROR) {
          onStartWithoutMapping?.(props.task);
          return;
        }
        setError(result.error);
      }
    });
  }

  const button = (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={`${iconButtonClassName} ${
        isActive
          ? "text-teal-400 hover:bg-muted hover:text-teal-300"
          : "text-muted-foreground hover:bg-muted hover:text-teal-400"
      }`}
      aria-label={tooltip}
      title={hasKimaiToken ? tooltip : undefined}
    >
      {isActive ? (
        <StopIcon className="size-5 animate-pulse" />
      ) : (
        <PlayIcon className="size-5" />
      )}
    </button>
  );

  return (
    <>
      {!hasKimaiToken ? (
        <span title={tooltip} className="inline-flex cursor-not-allowed">
          {button}
        </span>
      ) : (
        button
      )}
      {error ? (
        <span className="sr-only" role="alert">
          {error}
        </span>
      ) : null}
    </>
  );
}
