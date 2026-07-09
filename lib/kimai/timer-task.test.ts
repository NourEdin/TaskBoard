import { describe, expect, it } from "vitest";
import {
  freshActiveTimerState,
  parseTaskFromDescription,
  resolveTimerRowState,
  timerTaskRefFromGitLabMr,
  timerTaskRefFromJiraIssue,
  timerTasksMatch,
  toActiveTimerState,
  validateTimerTaskRef,
} from "@/lib/kimai/timer-task";
import type { KimaiTimesheet } from "@/lib/kimai/types";

describe("validateTimerTaskRef", () => {
  it("accepts valid Jira task refs", () => {
    expect(
      validateTimerTaskRef({
        source: "jira",
        externalId: "RTG-42",
        label: "Fix login",
        jiraProjectKey: "RTG",
      }),
    ).toBeNull();
  });

  it("accepts valid manual task refs", () => {
    expect(
      validateTimerTaskRef({
        source: "manual",
        externalId: "todo-1",
        label: "Buy milk",
      }),
    ).toBeNull();
  });

  it("rejects invalid sources", () => {
    expect(
      validateTimerTaskRef({
        source: "calendar" as "manual",
        externalId: "todo-1",
        label: "Task",
      }),
    ).toBe("Invalid task source.");
  });

  it("accepts valid GitLab task refs", () => {
    expect(
      validateTimerTaskRef({
        source: "gitlab",
        externalId: "!42",
        label: "Fix login",
        gitlabProjectPath: "group/service",
      }),
    ).toBeNull();
  });

  it("requires a GitLab project path for GitLab tasks", () => {
    expect(
      validateTimerTaskRef({
        source: "gitlab",
        externalId: "!42",
        label: "Fix login",
      }),
    ).toBe("Invalid GitLab project path.");
  });

  it("rejects empty external ids and oversized labels", () => {
    expect(
      validateTimerTaskRef({
        source: "manual",
        externalId: "",
        label: "Task",
      }),
    ).toBe("Invalid task id.");

    expect(
      validateTimerTaskRef({
        source: "manual",
        externalId: "todo-1",
        label: "x".repeat(501),
      }),
    ).toBe("Invalid task label.");
  });

  it("requires a Jira project key for Jira tasks", () => {
    expect(
      validateTimerTaskRef({
        source: "jira",
        externalId: "RTG-42",
        label: "Fix login",
      }),
    ).toBe("Invalid Jira project key.");
  });
});

describe("timerTasksMatch", () => {
  it("matches tasks with the same source and external id", () => {
    const jiraTask = timerTaskRefFromJiraIssue({
      key: "RTG-42",
      summary: "Fix login",
      project: "RTG",
    });

    expect(
      timerTasksMatch(jiraTask, {
        source: "jira",
        externalId: "RTG-42",
        label: "Different label",
        jiraProjectKey: "RTG",
      }),
    ).toBe(true);
  });

  it("does not match tasks from different sources or ids", () => {
    const jiraTask = timerTaskRefFromJiraIssue({
      key: "RTG-42",
      summary: "Fix login",
      project: "RTG",
    });

    expect(
      timerTasksMatch(jiraTask, {
        source: "manual",
        externalId: "RTG-42",
        label: "Fix login",
      }),
    ).toBe(false);
  });
});

describe("resolveTimerRowState", () => {
  it("marks a row active when the active timer task matches", () => {
    const task = timerTaskRefFromJiraIssue({
      key: "RTG-42",
      summary: "Fix login",
      project: "RTG",
    });

    expect(
      resolveTimerRowState(task, {
        timesheetId: 9,
        label: "Fix login",
        begin: "2026-06-25T10:00:00+0200",
        elapsedSeconds: 10,
        elapsedComputedAt: "2026-06-25T10:00:10+0200",
        task,
      }),
    ).toEqual({ isActive: true, activeTimesheetId: 9 });
  });

  it("returns inactive when no active task matches", () => {
    const task = timerTaskRefFromJiraIssue({
      key: "RTG-42",
      summary: "Fix login",
      project: "RTG",
    });

    expect(resolveTimerRowState(task, null)).toEqual({ isActive: false });
    expect(
      resolveTimerRowState(task, {
        timesheetId: 9,
        label: "Client support call",
        begin: "2026-06-25T10:00:00+0200",
        elapsedSeconds: 10,
        elapsedComputedAt: "2026-06-25T10:00:10+0200",
      }),
    ).toEqual({ isActive: false });
  });

  it("marks a GitLab MR row active when the active timer task matches", () => {
    const task = timerTaskRefFromGitLabMr({
      iid: 42,
      title: "Fix login",
      projectPath: "group/service",
    });

    expect(
      resolveTimerRowState(task, {
        timesheetId: 12,
        label: "Fix login",
        begin: "2026-06-25T10:00:00+0200",
        elapsedSeconds: 10,
        elapsedComputedAt: "2026-06-25T10:00:10+0200",
        task,
      }),
    ).toEqual({ isActive: true, activeTimesheetId: 12 });
  });
});

describe("timerTaskRefFromGitLabMr", () => {
  it("builds a GitLab task ref from merge request data", () => {
    expect(
      timerTaskRefFromGitLabMr({
        iid: 42,
        title: "Fix login",
        projectPath: "group/service",
      }),
    ).toEqual({
      source: "gitlab",
      externalId: "!42",
      label: "Fix login",
      gitlabProjectPath: "group/service",
    });
  });
});

describe("parseTaskFromDescription", () => {
  it("parses Jira descriptions into task refs", () => {
    expect(parseTaskFromDescription("RTG-42: Mock assigned issue")).toEqual({
      source: "jira",
      externalId: "RTG-42",
      label: "Mock assigned issue",
      jiraProjectKey: "RTG",
    });
  });

  it("parses GitLab descriptions into task refs", () => {
    expect(
      parseTaskFromDescription("group/service!42: Fix login flow"),
    ).toEqual({
      source: "gitlab",
      externalId: "!42",
      label: "Fix login flow",
      gitlabProjectPath: "group/service",
    });
  });

  it("returns null for manual or unknown descriptions", () => {
    expect(parseTaskFromDescription("Buy milk")).toBeNull();
    expect(parseTaskFromDescription(null)).toBeNull();
  });
});

describe("toActiveTimerState", () => {
  const timesheet: KimaiTimesheet = {
    id: 7,
    begin: "2026-06-25T10:00:00+0200",
    end: null,
    duration: 0,
    description: "RTG-42: Mock assigned issue",
    project: { id: 1, name: "Internal" },
    activity: { id: 10, name: "Development", projectId: 1 },
  };

  it("falls back to begin when Kimai duration is zero on fetch", () => {
    const now = new Date("2026-06-25T10:00:45+0200");
    expect(toActiveTimerState(timesheet, now)).toEqual({
      timesheetId: 7,
      label: "Mock assigned issue",
      begin: "2026-06-25T10:00:00+0200",
      elapsedSeconds: 45,
      elapsedComputedAt: now.toISOString(),
      task: {
        source: "jira",
        externalId: "RTG-42",
        label: "Mock assigned issue",
        jiraProjectKey: "RTG",
      },
    });
  });

  it("uses Kimai duration when available for running entries", () => {
    const now = new Date("2026-06-25T10:00:45+0200");
    expect(
      toActiveTimerState({ ...timesheet, duration: 30 }, now).elapsedSeconds,
    ).toBe(30);
  });

  it("starts a fresh timer at zero even when begin is minute-precision", () => {
    const now = new Date("2026-06-25T10:00:45+0200");
    expect(freshActiveTimerState(timesheet, now)).toEqual({
      timesheetId: 7,
      label: "Mock assigned issue",
      begin: "2026-06-25T10:00:00+0200",
      elapsedSeconds: 0,
      elapsedComputedAt: now.toISOString(),
      task: {
        source: "jira",
        externalId: "RTG-42",
        label: "Mock assigned issue",
        jiraProjectKey: "RTG",
      },
    });
  });

  it("falls back to the timesheet description when no task ref is known", () => {
    const restarted: KimaiTimesheet = {
      ...timesheet,
      duration: 60,
      description: "Client support call",
    };
    const now = new Date("2026-06-25T10:01:00+0200");

    expect(toActiveTimerState(restarted, now)).toEqual({
      timesheetId: 7,
      label: "Client support call",
      begin: "2026-06-25T10:00:00+0200",
      elapsedSeconds: 60,
      elapsedComputedAt: now.toISOString(),
    });
  });
});
