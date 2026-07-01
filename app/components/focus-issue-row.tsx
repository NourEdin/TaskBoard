"use client";

import { useEffect, useState, useTransition } from "react";
import {
  hideFocusItemAction,
  restoreFocusItemAction,
  snoozeFocusItemAction,
} from "@/app/actions/focus";
import { TimerControlButton } from "@/app/components/timer-control-button";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import type { FocusJiraIssue } from "@/lib/jira";
import { getTimerActiveRowClass } from "@/lib/kimai/timer-row";
import {
  resolveTimerRowState,
  timerTaskRefFromJiraIssue,
} from "@/lib/kimai/timer-task";

const iconButtonClassName =
  "inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--radius)] text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

type FocusIssueRowProps = {
  issue: FocusJiraIssue;
  mode: "active" | "hidden";
  dismissalKind?: "hide" | "snooze";
  snoozeUntil?: string | null;
};

export function FocusIssueRow({
  issue,
  mode,
  dismissalKind,
  snoozeUntil,
}: FocusIssueRowProps) {
  const { hasKimaiToken = false, activeTimer = null, onStartWithoutMapping } =
    useKimaiTimer();
  const task = timerTaskRefFromJiraIssue(issue);
  const { isActive, activeTimesheetId } = resolveTimerRowState(task, activeTimer);
  const [timezoneOffset, setTimezoneOffset] = useState(0);
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setTimezoneOffset(new Date().getTimezoneOffset());
  }, []);

  function runAction(
    action: (formData: FormData) => Promise<void>,
    formData: FormData,
  ) {
    startTransition(async () => {
      await action(formData);
      setSnoozeOpen(false);
    });
  }

  return (
    <li
      className={
        isActive
          ? getTimerActiveRowClass(true)
          : "border-l-4 border-l-primary"
      }
    >
      <div className="flex flex-col gap-1.5 px-3 py-2 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="shrink-0 rounded-[var(--radius)] bg-secondary px-2 py-0.5 text-xs font-medium text-blue-400">
            Jira
          </span>
          <a
            href={issue.url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-sm font-medium text-primary hover:underline"
          >
            {issue.key}
          </a>
          <a
            href={issue.url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 flex-1 break-words text-sm text-foreground hover:underline"
          >
            {issue.summary}
          </a>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>{issue.status}</span>
          <span>{issue.priority}</span>
          {mode === "hidden" && dismissalKind === "snooze" && snoozeUntil ? (
            <span className="text-xs">
              Until {new Date(snoozeUntil).toLocaleString()}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
          <TimerControlButton
            task={task}
            hasKimaiToken={hasKimaiToken}
            isActive={isActive}
            activeTimesheetId={activeTimesheetId}
            onStartWithoutMapping={onStartWithoutMapping}
          />
          {mode === "active" ? (
            <>
              <form
                action={(formData) => {
                  runAction(hideFocusItemAction, formData);
                }}
              >
                <input type="hidden" name="source" value="jira" />
                <input type="hidden" name="externalId" value={issue.key} />
                <button
                  type="submit"
                  className={iconButtonClassName}
                  aria-label={`Hide ${issue.key} from focus`}
                  title="Hide from focus"
                  disabled={isPending}
                >
                  <span aria-hidden="true">⊘</span>
                </button>
              </form>
              <div className="relative">
                <button
                  type="button"
                  className={iconButtonClassName}
                  aria-label={`Snooze ${issue.key}`}
                  title="Snooze"
                  aria-expanded={snoozeOpen}
                  disabled={isPending}
                  onClick={() => setSnoozeOpen((open) => !open)}
                >
                  <span aria-hidden="true">⏰</span>
                </button>
                {snoozeOpen ? (
                  <div className="absolute right-0 z-10 mt-1 min-w-[10rem] overflow-hidden rounded-[var(--radius)] border border-border bg-popover py-1 shadow-lg">
                    {(
                      [
                        ["eod", "Later today"],
                        ["tomorrow", "Tomorrow"],
                        ["next_week", "Next week"],
                      ] as const
                    ).map(([preset, label]) => (
                      <form
                        key={preset}
                        action={(formData) => {
                          runAction(snoozeFocusItemAction, formData);
                        }}
                      >
                        <input type="hidden" name="source" value="jira" />
                        <input type="hidden" name="externalId" value={issue.key} />
                        <input type="hidden" name="preset" value={preset} />
                        <input
                          type="hidden"
                          name="timezoneOffset"
                          value={timezoneOffset}
                        />
                        <button
                          type="submit"
                          className="flex min-h-11 w-full items-center px-4 text-left text-sm text-foreground transition-colors hover:bg-muted"
                        >
                          {label}
                        </button>
                      </form>
                    ))}
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <form
              action={(formData) => {
                runAction(restoreFocusItemAction, formData);
              }}
            >
              <input type="hidden" name="source" value="jira" />
              <input type="hidden" name="externalId" value={issue.key} />
              <button
                type="submit"
                className={iconButtonClassName}
                aria-label={`Restore ${issue.key} to focus`}
                title="Restore to focus"
                disabled={isPending}
              >
                <span aria-hidden="true">↩</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </li>
  );
}
