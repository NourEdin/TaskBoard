import { describe, expect, it, vi } from "vitest";
import {
  fetchE2eJiraProjectStatuses,
  fetchJiraProjectStatuses,
} from "@/lib/jira-project-statuses";

vi.mock("@/lib/jira", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/jira")>();
  return {
    ...actual,
    fetchAssignedOpenProjects: vi.fn(),
  };
});

import { fetchAssignedOpenProjects } from "@/lib/jira";

const mockedFetchAssignedOpenProjects = vi.mocked(fetchAssignedOpenProjects);

describe("fetchE2eJiraProjectStatuses", () => {
  it("returns only projects with assigned fixture issues", () => {
    const result = fetchE2eJiraProjectStatuses();

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.projects.map((project) => project.projectKey)).toEqual([
      "OPS",
      "RTG",
      "WEB",
    ]);
  });
});

describe("fetchJiraProjectStatuses", () => {
  it("loads statuses only for projects with assigned open issues", async () => {
    mockedFetchAssignedOpenProjects.mockResolvedValue({
      ok: true,
      projects: [
        { projectKey: "RTG", projectName: "RTG" },
        { projectKey: "WEB", projectName: "Website" },
      ],
    });

    const fetchFn = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/project/RTG/statuses")) {
        return Promise.resolve({
          ok: true,
          json: async () => [{ statuses: [{ name: "In Review" }] }],
        });
      }
      if (url.includes("/project/WEB/statuses")) {
        return Promise.resolve({
          ok: true,
          json: async () => [{ statuses: [{ name: "To Do" }] }],
        });
      }
      if (url.includes("/project/ORG/statuses")) {
        return Promise.resolve({
          ok: true,
          json: async () => [{ statuses: [{ name: "Done" }] }],
        });
      }
      return Promise.resolve({ ok: false });
    });

    const result = await fetchJiraProjectStatuses({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      projects: [
        {
          projectKey: "RTG",
          projectName: "RTG",
          statuses: ["In Review"],
        },
        {
          projectKey: "WEB",
          projectName: "Website",
          statuses: ["To Do"],
        },
      ],
    });

    expect(fetchFn).not.toHaveBeenCalledWith(
      expect.stringContaining("/project/ORG/statuses"),
      expect.anything(),
    );
  });

  it("includes saved project keys even when no assigned issues remain", async () => {
    mockedFetchAssignedOpenProjects.mockResolvedValue({
      ok: true,
      projects: [],
    });

    const fetchFn = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/project/LEG/statuses")) {
        return Promise.resolve({
          ok: true,
          json: async () => [{ statuses: [{ name: "Waiting" }] }],
        });
      }
      if (url.endsWith("/project/LEG")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ name: "Legacy Project" }),
        });
      }
      return Promise.resolve({ ok: false });
    });

    const result = await fetchJiraProjectStatuses({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      extraProjectKeys: ["LEG"],
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      projects: [
        {
          projectKey: "LEG",
          projectName: "Legacy Project",
          statuses: ["Waiting"],
        },
      ],
    });
  });
});
