import { describe, expect, it } from "vitest";
import { buildTimesheetDescription } from "@/lib/kimai/description";

describe("buildTimesheetDescription", () => {
  it("formats Jira tasks as issue key plus summary", () => {
    expect(
      buildTimesheetDescription({
        source: "jira",
        externalId: "RTG-42",
        label: "Mock assigned issue",
        jiraProjectKey: "RTG",
      }),
    ).toBe("RTG-42: Mock assigned issue");
  });

  it("formats GitLab tasks as project path, MR iid, and title", () => {
    expect(
      buildTimesheetDescription({
        source: "gitlab",
        externalId: "!42",
        label: "Fix login flow",
        gitlabProjectPath: "group/service",
      }),
    ).toBe("group/service!42: Fix login flow");
  });

  it("uses the todo title for manual tasks", () => {
    expect(
      buildTimesheetDescription({
        source: "manual",
        externalId: "todo-1",
        label: "Buy milk",
      }),
    ).toBe("Buy milk");
  });
});
