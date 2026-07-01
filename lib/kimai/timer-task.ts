import { sanitizeJqlLiteral } from "@/lib/jira";
import type { ActiveTimerState, KimaiTimesheet, TimerTaskRef } from "@/lib/kimai/types";
import { computeElapsedSeconds, resolveRunningElapsedSeconds } from "@/lib/kimai/elapsed";

const ALLOWED_SOURCES = new Set<TimerTaskRef["source"]>(["jira", "manual"]);
const MAX_LABEL_LENGTH = 500;
const MAX_EXTERNAL_ID_LENGTH = 64;
const JIRA_ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9]+-\d+$/;
const JIRA_DESCRIPTION_PATTERN = /^([A-Z][A-Z0-9]+-\d+): (.*)$/;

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

  const match = JIRA_DESCRIPTION_PATTERN.exec(description);
  if (!match) {
    return null;
  }

  const externalId = match[1];
  const label = match[2];
  const jiraProjectKey = externalId.split("-")[0];

  return {
    source: "jira",
    externalId,
    label,
    jiraProjectKey,
  };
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
