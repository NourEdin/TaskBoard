"use client";

import { useTransition } from "react";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";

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

export function ActiveTimerStopButton() {
  const { activeTimer, stopActiveTimer } = useKimaiTimer();
  const [isPending, startTransition] = useTransition();

  if (!activeTimer) {
    return null;
  }

  const label = activeTimer.label.trim() || "timer";

  return (
    <button
      type="button"
      onClick={() => {
        startTransition(async () => {
          await stopActiveTimer();
        });
      }}
      disabled={isPending}
      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius)] border border-teal-400/40 bg-teal-400/10 px-3 text-sm font-medium text-teal-400 transition-colors hover:bg-teal-400/20 disabled:cursor-not-allowed disabled:opacity-50"
      aria-label={`Stop timer for ${label}`}
      title={`Stop timer for ${label}`}
      data-testid="active-timer-stop"
    >
      <StopIcon className="size-4" />
      <span className="hidden sm:inline">Stop</span>
    </button>
  );
}
