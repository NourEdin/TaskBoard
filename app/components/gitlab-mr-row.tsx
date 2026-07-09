"use client";

import { TimerControlButton } from "@/app/components/timer-control-button";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import type { GitLabMergeRequest } from "@/lib/gitlab/client";
import { getTimerActiveRowClass } from "@/lib/kimai/timer-row";
import {
  resolveTimerRowState,
  timerTaskRefFromGitLabMr,
} from "@/lib/kimai/timer-task";

type GitLabMrRowProps = {
  mergeRequest: GitLabMergeRequest;
};

function formatReviewMeta(mergeRequest: GitLabMergeRequest): string {
  if (mergeRequest.queue === "reviewer") {
    return mergeRequest.authorName;
  }
  return "Created by me";
}

function formatWipLabel(mergeRequest: GitLabMergeRequest): string | null {
  if (mergeRequest.isDraft) {
    return "Draft";
  }
  if (mergeRequest.isWip) {
    return "WIP";
  }
  return null;
}

export function GitLabMrRow({ mergeRequest }: GitLabMrRowProps) {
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

  const reference = mergeRequest.projectPath
    ? `${mergeRequest.projectPath}!${mergeRequest.iid}`
    : `!${mergeRequest.iid}`;
  const wipLabel = formatWipLabel(mergeRequest);

  return (
    <li
      className={`border-b border-border last:border-b-0 ${getTimerActiveRowClass(isActive)}`}
    >
      <div className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-3">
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
          {mergeRequest.projectPath ? (
            <span className="break-all">{mergeRequest.projectPath}</span>
          ) : null}
          <span>{formatReviewMeta(mergeRequest)}</span>
          {wipLabel ? <span>{wipLabel}</span> : null}
          {task ? (
            <TimerControlButton
              task={task}
              hasKimaiToken={hasKimaiToken}
              isActive={isActive}
              activeTimesheetId={activeTimesheetId}
              onStartWithoutMapping={onStartWithoutMapping}
            />
          ) : null}
        </div>
      </div>
    </li>
  );
}
