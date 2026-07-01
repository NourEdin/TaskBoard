import type { KimaiActivity } from "@/lib/kimai/types";

/** Global Kimai activities (no project) are available for every project. */
export const KIMAI_GLOBAL_ACTIVITY_PROJECT_ID = 0;

export function groupKimaiActivitiesByProject(
  activities: KimaiActivity[],
): Map<number, KimaiActivity[]> {
  const grouped = new Map<number, KimaiActivity[]>();

  for (const activity of activities) {
    const existing = grouped.get(activity.projectId) ?? [];
    existing.push(activity);
    grouped.set(activity.projectId, existing);
  }

  for (const projectActivities of grouped.values()) {
    projectActivities.sort((left, right) => left.name.localeCompare(right.name));
  }

  return grouped;
}

export function activitiesForKimaiProject(
  activitiesByProject: Map<number, KimaiActivity[]>,
  projectId: number,
): KimaiActivity[] {
  const globalActivities =
    activitiesByProject.get(KIMAI_GLOBAL_ACTIVITY_PROJECT_ID) ?? [];
  const projectActivities = activitiesByProject.get(projectId) ?? [];

  if (globalActivities.length === 0) {
    return projectActivities;
  }

  if (projectActivities.length === 0) {
    return globalActivities;
  }

  const merged = new Map<number, KimaiActivity>();
  for (const activity of [...globalActivities, ...projectActivities]) {
    merged.set(activity.id, activity);
  }

  return [...merged.values()].sort((left, right) =>
    left.name.localeCompare(right.name),
  );
}
