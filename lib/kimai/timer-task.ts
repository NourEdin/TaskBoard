import { sanitizeGitLabProjectPath } from "@/lib/gitlab-list-params";
import { sanitizeJqlLiteral } from "@/lib/jira";
import type { ActiveTimerState, KimaiTimesheet, TimerTaskRef } from "@/lib/kimai/types";
import { computeElapsedSeconds, resolveRunningElapsedSeconds } from "@/lib/kimai/elapsed";

const ALLOWED_SOURCES = new Set<TimerTaskRef["source"]>(["jira", "manual", "gitlab"]);
const MAX_LABEL_LENGTH = 500;
const MAX_EXTERNAL_ID_LENGTH = 64;
const JIRA_ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9]+-\d+$/;
const JIRA_DESCRIPTION_PATTERN = /^([A-Z][A-Z0-9]+-\d+): (.*)$/;
const GITLAB_EXTERNAL_ID_PATTERN = /^!?\d+$/;
const GITLAB_DESCRIPTION_PATTERN = /^(.+)!(\d+): (.*)$/;

export function validateTimerTaskRef(task: TimerTaskRef): string | null {
  if (!ALLOWED_SOURCES.has(task.source)) {
    return "Invalid task source.";
  }

  const externalId = task.externalId.trim();
  if (!externalId || externalId.length > MAX_EXTERNAL_ID_LENGTH) {
    return "Invalid task id.";
  }

  if (task.source === "jira" && !JIRA_ISSUE_KEY_PATTERN.test(externalId)) {
    return "Invalid Jira issue key.";
  }

  if (task.source === "gitlab" && !GITLAB_EXTERNAL_ID_PATTERN.test(externalId)) {
    return "Invalid GitLab merge request id.";
  }

  const label = task.label.trim();
  if (!label || label.length > MAX_LABEL_LENGTH) {
    return "Invalid task label.";
  }

  if (task.source === "jira") {
    const jiraProjectKey = task.jiraProjectKey?.trim();
    if (!jiraProjectKey || sanitizeJqlLiteral(jiraProjectKey) === null) {
      return "Invalid Jira project key.";
    }
  }

  if (task.source === "gitlab") {
    const gitlabProjectPath = sanitizeGitLabProjectPath(task.gitlabProjectPath);
    if (!gitlabProjectPath) {
      return "Invalid GitLab project path.";
    }
  }

  return null;
}

export const TIMER_MAPPING_REQUIRED_ERROR =
  "Select a Kimai project and activity before starting the timer.";

export function timerTasksMatch(a: TimerTaskRef, b: TimerTaskRef): boolean {
  return a.source === b.source && a.externalId === b.externalId;
}

export function timerTaskRefFromJiraIssue(issue: {
  key: string;
  summary: string;
  project: string;
}): TimerTaskRef {
  return {
    source: "jira",
    externalId: issue.key,
    label: issue.summary,
    jiraProjectKey: issue.project,
  };
}

export function timerTaskRefFromGitLabMr(mr: {
  iid: number;
  title: string;
  projectPath: string;
}): TimerTaskRef {
  return {
    source: "gitlab",
    externalId: `!${mr.iid}`,
    label: mr.title,
    gitlabProjectPath: mr.projectPath,
  };
}

export function timerTaskRefFromManualTodo(todo: {
  id: string;
  title: string;
}): TimerTaskRef {
  return {
    source: "manual",
    externalId: todo.id,
    label: todo.title,
  };
}

export function resolveTimerRowState(
  task: TimerTaskRef,
  activeTimer?: ActiveTimerState | null,
): { isActive: boolean; activeTimesheetId?: number } {
  if (!activeTimer?.task || !timerTasksMatch(activeTimer.task, task)) {
    return { isActive: false };
  }

  return { isActive: true, activeTimesheetId: activeTimer.timesheetId };
}

export function parseTaskFromDescription(
  description: string | null,
): TimerTaskRef | null {
  if (!description) {
    return null;
  }

  const jiraMatch = JIRA_DESCRIPTION_PATTERN.exec(description);
  if (jiraMatch) {
    const externalId = jiraMatch[1];
    const label = jiraMatch[2];
    const jiraProjectKey = externalId.split("-")[0];

    return {
      source: "jira",
      externalId,
      label,
      jiraProjectKey,
    };
  }

  const gitlabMatch = GITLAB_DESCRIPTION_PATTERN.exec(description);
  if (gitlabMatch) {
    const gitlabProjectPath = gitlabMatch[1];
    const iid = gitlabMatch[2];
    const label = gitlabMatch[3];

    return {
      source: "gitlab",
      externalId: `!${iid}`,
      label,
      gitlabProjectPath,
    };
  }

  return null;
}

export function toActiveTimerState(
  timesheet: KimaiTimesheet,
  now: Date = new Date(),
): ActiveTimerState {
  const task = parseTaskFromDescription(timesheet.description);
  const label = task?.label ?? timesheet.description?.trim() ?? "Timer";

  const running = timesheet.end === null;

  return {
    timesheetId: timesheet.id,
    label,
    begin: timesheet.begin,
    elapsedSeconds: running
      ? resolveRunningElapsedSeconds(timesheet, now)
      : computeElapsedSeconds(timesheet.begin, now),
    elapsedComputedAt: now.toISOString(),
    ...(task ? { task } : {}),
  };
}

/** Active timer immediately after start/restart — always zero, not begin-derived. */
export function freshActiveTimerState(
  timesheet: KimaiTimesheet,
  now: Date = new Date(),
): ActiveTimerState {
  return {
    ...toActiveTimerState(timesheet, now),
    elapsedSeconds: 0,
    elapsedComputedAt: now.toISOString(),
  };
}
