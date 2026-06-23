import { describe, expect, it, vi } from "vitest";
import {
  buildAssigneeOpenJql,
  fetchAssignedOpenIssues,
  fetchE2eJiraFixture,
  isE2eJiraMockRequest,
  mapJiraSearchResponse,
} from "@/lib/jira";

describe("buildAssigneeOpenJql", () => {
  it("returns the assignee-open filter", () => {
    expect(buildAssigneeOpenJql()).toBe(
      "assignee = currentUser() AND statusCategory != Done",
    );
  });
});

describe("mapJiraSearchResponse", () => {
  const siteUrl = "https://example.atlassian.net";

  it("maps Jira search JSON to in-app issues", () => {
    const issues = mapJiraSearchResponse(
      {
        issues: [
          {
            key: "PROJ-1",
            fields: {
              summary: "Fix login bug",
              status: { name: "In Progress" },
              priority: { name: "High" },
            },
          },
          {
            key: "PROJ-2",
            fields: {
              summary: "Update docs",
            },
          },
        ],
      },
      siteUrl,
    );

    expect(issues).toEqual([
      {
        key: "PROJ-1",
        summary: "Fix login bug",
        status: "In Progress",
        priority: "High",
        url: "https://example.atlassian.net/browse/PROJ-1",
      },
      {
        key: "PROJ-2",
        summary: "Update docs",
        status: "Unknown",
        priority: "None",
        url: "https://example.atlassian.net/browse/PROJ-2",
      },
    ]);
  });

  it("strips trailing slash from site URL", () => {
    const issues = mapJiraSearchResponse(
      {
        issues: [{ key: "X-1", fields: { summary: "Task" } }],
      },
      "https://example.atlassian.net/",
    );

    expect(issues[0]?.url).toBe("https://example.atlassian.net/browse/X-1");
  });

  it("returns empty array when issues missing", () => {
    expect(mapJiraSearchResponse({}, siteUrl)).toEqual([]);
  });
});

describe("isE2eJiraMockRequest", () => {
  it("accepts the mock header outside production", () => {
    expect(isE2eJiraMockRequest("1")).toBe(true);
    expect(isE2eJiraMockRequest("0")).toBe(false);
    expect(isE2eJiraMockRequest(null)).toBe(false);
  });
});

describe("fetchE2eJiraFixture", () => {
  it("returns mapped fixture issues for the configured site URL", () => {
    const result = fetchE2eJiraFixture("https://example.atlassian.net");

    expect(result).toEqual({
      ok: true,
      issues: [
        {
          key: "RTG-42",
          summary: "Mock assigned issue",
          status: "In Progress",
          priority: "Medium",
          url: "https://example.atlassian.net/browse/RTG-42",
        },
        {
          key: "RTG-99",
          summary: "Second mock issue",
          status: "To Do",
          priority: "Low",
          url: "https://example.atlassian.net/browse/RTG-99",
        },
      ],
    });
  });
});

describe("fetchAssignedOpenIssues", () => {
  it("posts JQL search and maps issues", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        issues: [
          {
            key: "ABC-1",
            fields: { summary: "Test", status: { name: "Open" }, priority: { name: "High" } },
          },
        ],
      }),
    });

    const result = await fetchAssignedOpenIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      issues: [
        {
          key: "ABC-1",
          summary: "Test",
          status: "Open",
          priority: "High",
          url: "https://example.atlassian.net/browse/ABC-1",
        },
      ],
    });

    expect(fetchFn).toHaveBeenCalledWith(
      "https://example.atlassian.net/rest/api/3/search/jql",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining(buildAssigneeOpenJql()),
      }),
    );
  });

  it("returns auth error without leaking token", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => "Unauthorized",
    });

    const result = await fetchAssignedOpenIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "bad-secret",
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      error: "Jira rejected the credentials. Check your API token and email.",
    });
    expect(JSON.stringify(result)).not.toContain("bad-secret");
  });
});
