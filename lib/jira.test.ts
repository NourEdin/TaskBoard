import { describe, expect, it, vi } from "vitest";
import {
  buildAssigneeOpenJql,
  deriveFilterOptions,
  fetchAssignedOpenIssues,
  fetchE2eJiraFixture,
  isE2eJiraMockRequest,
  issueMatchesSearch,
  mapJiraSearchResponse,
  needsClientSideJiraSearch,
  sanitizeJqlLiteral,
  sanitizeJqlSearchTerm,
} from "@/lib/jira";
import { computeJiraTotalPages, parseJiraListParams } from "@/lib/jira-list-params";

describe("needsClientSideJiraSearch", () => {
  it("requires client-side matching for short terms and lucene specials", () => {
    expect(needsClientSideJiraSearch("be")).toBe(true);
    expect(needsClientSideJiraSearch("[BE]")).toBe(true);
    expect(needsClientSideJiraSearch('bad" OR 1=1')).toBe(true);
    expect(needsClientSideJiraSearch("techie")).toBe(false);
    expect(needsClientSideJiraSearch("RTG-42")).toBe(false);
    expect(needsClientSideJiraSearch("")).toBe(false);
  });
});

describe("issueMatchesSearch", () => {
  const issue = {
    key: "RTG-50",
    summary: "[BE] Techieplus.plus Deployment Checklist",
    project: "RTG",
    status: "To Do",
    priority: "Medium",
    url: "https://example.atlassian.net/browse/RTG-50",
  };

  it("matches summary substrings regardless of length or brackets", () => {
    expect(issueMatchesSearch(issue, "techie")).toBe(true);
    expect(issueMatchesSearch(issue, "be")).toBe(true);
    expect(issueMatchesSearch(issue, "[BE]")).toBe(true);
    expect(issueMatchesSearch(issue, "RTG-50")).toBe(true);
    expect(issueMatchesSearch(issue, "missing")).toBe(false);
  });
});

describe("buildAssigneeOpenJql", () => {
  it("returns the assignee-open filter", () => {
    expect(buildAssigneeOpenJql()).toBe(
      "assignee = currentUser() AND statusCategory != Done",
    );
  });

  it("appends project, priority, status, search, and sort clauses", () => {
    expect(
      buildAssigneeOpenJql({
        filters: {
          project: "RTG",
          priority: "High",
          status: "In Progress",
        },
        search: "login",
        sort: { field: "priority", direction: "desc" },
      }),
    ).toBe(
      'assignee = currentUser() AND statusCategory != Done AND project = "RTG" AND priority = "High" AND status = "In Progress" AND (summary ~ "login*" OR key = "LOGIN" OR key = "LOGIN*") ORDER BY priority DESC',
    );
  });

  it("ignores unsafe filter values", () => {
    expect(
      buildAssigneeOpenJql({
        filters: { project: 'RTG" OR 1=1' },
        search: 'bad" OR 1=1',
      }),
    ).toBe("assignee = currentUser() AND statusCategory != Done");
  });

  it("restricts to active sprints when requested", () => {
    expect(
      buildAssigneeOpenJql({
        activeSprintsOnly: true,
        filters: { project: "RTG" },
      }),
    ).toBe(
      'assignee = currentUser() AND statusCategory != Done AND sprint in openSprints() AND project = "RTG"',
    );
  });
});

describe("sanitizeJql helpers", () => {
  it("rejects quotes, backslashes, and newlines", () => {
    expect(sanitizeJqlLiteral('RTG"')).toBeNull();
    expect(sanitizeJqlLiteral("RTG\\")).toBeNull();
    expect(sanitizeJqlSearchTerm("line\nbreak")).toBeNull();
  });

  it("rejects backslashes in literals", () => {
    expect(sanitizeJqlLiteral("RTG\\dev")).toBeNull();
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
              project: { key: "PROJ", name: "Project" },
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
        project: "PROJ",
        status: "In Progress",
        priority: "High",
        url: "https://example.atlassian.net/browse/PROJ-1",
      },
      {
        key: "PROJ-2",
        summary: "Update docs",
        project: "PROJ",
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

describe("deriveFilterOptions", () => {
  it("returns sorted distinct values", () => {
    expect(
      deriveFilterOptions([
        {
          key: "A-1",
          summary: "A",
          project: "WEB",
          status: "To Do",
          priority: "Low",
          url: "https://example.atlassian.net/browse/A-1",
        },
        {
          key: "B-1",
          summary: "B",
          project: "OPS",
          status: "In Progress",
          priority: "High",
          url: "https://example.atlassian.net/browse/B-1",
        },
      ]),
    ).toEqual({
      projects: ["OPS", "WEB"],
      priorities: ["High", "Low"],
      statuses: ["In Progress", "To Do"],
    });
  });
});

describe("isE2eJiraMockRequest", () => {
  it("accepts the mock header outside production", () => {
    expect(isE2eJiraMockRequest("1")).toBe(true);
    expect(isE2eJiraMockRequest("0")).toBe(false);
    expect(isE2eJiraMockRequest(null)).toBe(false);
  });
});

describe("computeJiraTotalPages", () => {
  it("returns zero for empty lists and ceil for partial pages", () => {
    expect(computeJiraTotalPages(0)).toBe(0);
    expect(computeJiraTotalPages(25)).toBe(1);
    expect(computeJiraTotalPages(26)).toBe(2);
  });
});

describe("fetchE2eJiraFixture", () => {
  it("returns mapped fixture issues for the configured site URL", () => {
    const result = fetchE2eJiraFixture(
      "https://example.atlassian.net",
      parseJiraListParams({}),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        {
          key: "RTG-42",
          summary: "Mock assigned issue",
          project: "RTG",
          status: "In Progress",
          priority: "Medium",
          url: "https://example.atlassian.net/browse/RTG-42",
        },
      ]),
    );
    expect(result.filterOptions.projects).toContain("RTG");
    expect(result.filterOptions.projects).toContain("OPS");
  });

  it("filters, sorts, and paginates fixture issues", () => {
    const filtered = fetchE2eJiraFixture(
      "https://example.atlassian.net",
      parseJiraListParams({
        jiraProject: "RTG",
        jiraSearch: "pagination",
        jiraSort: "priority",
        jiraOrder: "desc",
      }),
    );

    expect(filtered.ok).toBe(true);
    if (!filtered.ok) {
      return;
    }

    expect(filtered.issues.length).toBeGreaterThan(0);
    expect(filtered.issues.every((issue) => issue.project === "RTG")).toBe(true);
    expect(filtered.issues.every((issue) => issue.summary.includes("Pagination"))).toBe(
      true,
    );

    const pageTwo = fetchE2eJiraFixture(
      "https://example.atlassian.net",
      parseJiraListParams({ jiraPage: "2" }),
    );

    expect(pageTwo.ok).toBe(true);
    if (!pageTwo.ok) {
      return;
    }

    expect(pageTwo.page).toBe(2);
    expect(pageTwo.issues[0]?.key).not.toBe(filtered.issues[0]?.key);
  });

  it("finds bracket-prefixed summaries for short and literal searches", () => {
    const byBe = fetchE2eJiraFixture(
      "https://example.atlassian.net",
      parseJiraListParams({ jiraSearch: "be" }),
    );
    const byBracket = fetchE2eJiraFixture(
      "https://example.atlassian.net",
      parseJiraListParams({ jiraSearch: "[BE]" }),
    );

    expect(byBe.ok).toBe(true);
    expect(byBracket.ok).toBe(true);
    if (!byBe.ok || !byBracket.ok) {
      return;
    }

    expect(byBe.issues.some((issue) => issue.key === "RTG-50")).toBe(true);
    expect(byBracket.issues.some((issue) => issue.key === "RTG-50")).toBe(true);
  });

  it("filters to active sprint fixture issues when enabled", () => {
    const all = fetchE2eJiraFixture(
      "https://example.atlassian.net",
      parseJiraListParams({}),
    );
    const activeOnly = fetchE2eJiraFixture(
      "https://example.atlassian.net",
      parseJiraListParams({ jiraActiveSprints: "1" }),
    );

    expect(all.ok).toBe(true);
    expect(activeOnly.ok).toBe(true);
    if (!all.ok || !activeOnly.ok) {
      return;
    }

    expect(all.issues.length).toBeGreaterThan(activeOnly.issues.length);
    expect(activeOnly.totalCount).toBe(4);
    expect(activeOnly.issues.map((issue) => issue.key).sort()).toEqual([
      "OPS-10",
      "RTG-42",
      "RTG-50",
      "WEB-5",
    ]);
  });
});

describe("fetchAssignedOpenIssues", () => {
  function createJiraFetchMock(
    searchResponse: Record<string, unknown>,
    approximateCount = 1,
  ) {
    return vi.fn().mockImplementation((url: string) => {
      if (url.includes("/search/approximate-count")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ count: approximateCount }),
        });
      }

      return Promise.resolve({
        ok: true,
        json: async () => searchResponse,
      });
    });
  }

  it("posts JQL search and maps issues", async () => {
    const fetchFn = createJiraFetchMock({
      issues: [
        {
          key: "ABC-1",
          fields: {
            summary: "Test",
            status: { name: "Open" },
            priority: { name: "High" },
            project: { key: "ABC" },
          },
        },
      ],
      isLast: true,
    });

    const result = await fetchAssignedOpenIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      listParams: parseJiraListParams({}),
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      issues: [
        {
          key: "ABC-1",
          summary: "Test",
          project: "ABC",
          status: "Open",
          priority: "High",
          url: "https://example.atlassian.net/browse/ABC-1",
        },
      ],
      filterOptions: {
        projects: ["ABC"],
        priorities: ["High"],
        statuses: ["Open"],
      },
      nextPageToken: undefined,
      isLast: true,
      page: 1,
      totalCount: 1,
    });

    expect(fetchFn).toHaveBeenCalledWith(
      "https://example.atlassian.net/rest/api/3/search/jql",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining(buildAssigneeOpenJql()),
      }),
    );
  });

  it("uses client-side search for short queries", async () => {
    const fetchFn = createJiraFetchMock({
      issues: [
        {
          key: "RTG-50",
          fields: {
            summary: "[BE] Techieplus.plus Deployment Checklist",
            status: { name: "To Do" },
            priority: { name: "Medium" },
            project: { key: "RTG" },
          },
        },
        {
          key: "RTG-99",
          fields: {
            summary: "Second mock issue",
            status: { name: "To Do" },
            priority: { name: "Low" },
            project: { key: "RTG" },
          },
        },
      ],
      isLast: true,
    });

    const result = await fetchAssignedOpenIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      listParams: parseJiraListParams({ jiraSearch: "be" }),
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.issues).toEqual([
      {
        key: "RTG-50",
        summary: "[BE] Techieplus.plus Deployment Checklist",
        project: "RTG",
        status: "To Do",
        priority: "Medium",
        url: "https://example.atlassian.net/browse/RTG-50",
      },
    ]);
    expect(result.totalCount).toBe(1);

    const firstBody = JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body));
    expect(firstBody.jql).not.toContain("summary ~");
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
      listParams: parseJiraListParams({}),
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      error: "Jira rejected the credentials. Check your API token and email.",
    });
    expect(JSON.stringify(result)).not.toContain("bad-secret");
  });

  it("does not log Jira debug output in production", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "production");

    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => "sensitive error body",
    });

    await fetchAssignedOpenIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      listParams: parseJiraListParams({}),
      fetchFn,
    });

    expect(
      infoSpy.mock.calls.some((call) => call[0] === "[jira]"),
    ).toBe(false);

    vi.unstubAllEnvs();
    infoSpy.mockRestore();
  });
});
