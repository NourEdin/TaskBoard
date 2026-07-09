import type { TimerTaskRef } from "@/lib/kimai/types";

export function buildTimesheetDescription(task: TimerTaskRef): string {
  if (task.source === "jira") {
    return `${task.externalId}: ${task.label}`;
  }

  if (task.source === "gitlab") {
    const iid = task.externalId.replace(/^!/, "");
    return `${task.gitlabProjectPath}!${iid}: ${task.label}`;
  }

  return task.label;
}
