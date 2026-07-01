import type { TimerTaskRef } from "@/lib/kimai/types";

export function buildTimesheetDescription(task: TimerTaskRef): string {
  if (task.source === "jira") {
    return `${task.externalId}: ${task.label}`;
  }
  return task.label;
}
