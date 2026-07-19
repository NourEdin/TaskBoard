"use client";

import { useEffect, useState, useTransition } from "react";
import {
  hideFocusItemAction,
  restoreFocusItemAction,
  snoozeFocusItemAction,
} from "@/app/actions/focus";
import { TimerControlButton } from "@/app/components/timer-control-button";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import type { FocusGitLabItem } from "@/lib/focus";
import { getTimerActiveRowClass } from "@/lib/kimai/timer-row";
import {
  resolveTimerRowState,
  timerTaskRefFromGitLabMr,
} from "@/lib/kimai/timer-task";

const iconButtonClassName =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius)] text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

type FocusGitLabMrRowProps = {
  mergeRequest: FocusGitLabItem;
  mode: "active" | "hidden";
  dismissalKind?: "hide" | "snooze";
  snoozeUntil?: string | null;
};

export function FocusGitLabMrRow({
  mergeRequest,
  mode,
  dismissalKind,
  snoozeUntil,
}: FocusGitLabMrRowProps) {
  const { hasKimaiToken = false, activeTimer = null, onStartWithoutMapping } =
    useKimaiTimer();
  const task = mergeRequest.projectPath
    ? timerTaskRefFromGitLabMr({
        iid: mergeRequest.iid,
        title: mergeRequest.title,
        projectPath: mergeRequest.projectPath,
      })
    : null;
  const { isActive, activeTimesheetId } = task
    ? resolveTimerRowState(task, activeTimer)
    : { isActive: false };
  const reference = mergeRequest.externalId;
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
          <span className="shrink-0 rounded-[var(--radius)] bg-secondary px-2 py-0.5 text-xs font-medium text-orange-400">
            GitLab
          </span>
          <a
            href={mergeRequest.webUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-sm font-medium text-primary hover:underline"
          >
            {reference}
          </a>
          <a
            href={mergeRequest.webUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 flex-1 break-words text-sm text-foreground hover:underline"
          >
            {mergeRequest.title}
          </a>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="break-all">{mergeRequest.projectPath}</span>
          <span>
            {mergeRequest.rule === "reviewer"
              ? mergeRequest.authorName
              : "Created by me"}
          </span>
          {mode === "hidden" && dismissalKind === "snooze" && snoozeUntil ? (
            <span className="text-xs">
              Until {new Date(snoozeUntil).toLocaleString()}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
          {task ? (
            <TimerControlButton
              task={task}
              hasKimaiToken={hasKimaiToken}
              isActive={isActive}
              activeTimesheetId={activeTimesheetId}
              onStartWithoutMapping={onStartWithoutMapping}
            />
          ) : null}
          {mode === "active" ? (
            <>
              <form
                action={(formData) => {
                  runAction(hideFocusItemAction, formData);
                }}
              >
                <input type="hidden" name="source" value="gitlab" />
                <input
                  type="hidden"
                  name="externalId"
                  value={mergeRequest.externalId}
                />
                <button
                  type="submit"
                  className={iconButtonClassName}
                  aria-label={`Hide ${reference} from focus`}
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
                  aria-label={`Snooze ${reference}`}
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
                        <input type="hidden" name="source" value="gitlab" />
                        <input
                          type="hidden"
                          name="externalId"
                          value={mergeRequest.externalId}
                        />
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
              <input type="hidden" name="source" value="gitlab" />
              <input
                type="hidden"
                name="externalId"
                value={mergeRequest.externalId}
              />
              <button
                type="submit"
                className={iconButtonClassName}
                aria-label={`Restore ${reference} to focus`}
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
