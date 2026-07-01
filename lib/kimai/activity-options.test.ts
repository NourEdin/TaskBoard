import { describe, expect, it } from "vitest";
import {
  activitiesForKimaiProject,
  groupKimaiActivitiesByProject,
  KIMAI_GLOBAL_ACTIVITY_PROJECT_ID,
} from "@/lib/kimai/activity-options";

describe("groupKimaiActivitiesByProject", () => {
  it("groups activities by project id", () => {
    const grouped = groupKimaiActivitiesByProject([
      { id: 2, name: "Support", projectId: 2 },
      { id: 1, name: "Development", projectId: 1 },
    ]);

    expect(grouped.get(1)?.map((activity) => activity.name)).toEqual([
      "Development",
    ]);
    expect(grouped.get(2)?.map((activity) => activity.name)).toEqual([
      "Support",
    ]);
  });
});

describe("activitiesForKimaiProject", () => {
  const grouped = groupKimaiActivitiesByProject([
    { id: 1, name: "Global activity", projectId: KIMAI_GLOBAL_ACTIVITY_PROJECT_ID },
    { id: 2, name: "Project activity", projectId: 5 },
  ]);

  it("includes global activities for every project", () => {
    expect(
      activitiesForKimaiProject(grouped, 5).map((activity) => activity.name),
    ).toEqual(["Global activity", "Project activity"]);
  });

  it("returns only global activities when a project has none", () => {
    expect(
      activitiesForKimaiProject(grouped, 9).map((activity) => activity.name),
    ).toEqual(["Global activity"]);
  });
});
