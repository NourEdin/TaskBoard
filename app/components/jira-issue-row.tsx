"use client";

import { TimerControlButton } from "@/app/components/timer-control-button";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import { getTimerActiveRowClass } from "@/lib/kimai/timer-row";
import {
  resolveTimerRowState,
  timerTaskRefFromJiraIssue,
} from "@/lib/kimai/timer-task";

type JiraIssueRowProps = {
  issue: {
    key: string;
    summary: string;
    project: string;
    status: string;
    priority: string;
    url: string;
  };
};

export function JiraIssueRow({ issue }: JiraIssueRowProps) {
  const { hasKimaiToken = false, activeTimer = null, onStartWithoutMapping } =
    useKimaiTimer();
  const task = timerTaskRefFromJiraIssue(issue);
  const { isActive, activeTimesheetId } = resolveTimerRowState(task, activeTimer);

  return (
    <li
      className={`border-b border-border last:border-b-0 ${getTimerActiveRowClass(isActive)}`}
    >
      <div className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-3">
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
          <TimerControlButton
            task={task}
            hasKimaiToken={hasKimaiToken}
            isActive={isActive}
            activeTimesheetId={activeTimesheetId}
            onStartWithoutMapping={onStartWithoutMapping}
          />
        </div>
      </div>
    </li>
  );
}
