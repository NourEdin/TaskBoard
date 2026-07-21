import { describe, expect, it, vi } from "vitest";
import {
  buildAssigneeOpenJql,
  buildInProgressFocusJql,
  buildStaleWaitingFocusJql,
  deriveFilterOptions,
  fetchAssignedOpenIssues,
  fetchE2eFocusFixture,
  fetchE2eJiraFixture,
  fetchFocusJiraIssues,
  filterStaleWaitingIssues,
  getJiraUser,
  getStaleReviewDays,
  isE2eJiraMockRequest,
  isIssueStaleByUpdated,
  issueMatchesWaitingColumn,
  issueMatchesSearch,
  mapJiraSearchResponse,
  mergeFocusIssues,
  needsClientSideJiraSearch,
  sanitizeJqlLiteral,
  sanitizeJqlSearchTerm,
  verifyJiraToken,
} from "@/lib/jira";
import { parseJiraListParams } from "@/lib/jira-list-params";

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
    updated: "2026-06-20T10:00:00.000Z",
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
              updated: "2026-06-24T12:00:00.000Z",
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
        updated: "2026-06-24T12:00:00.000Z",
      },
      {
        key: "PROJ-2",
        summary: "Update docs",
        project: "PROJ",
        status: "Unknown",
        priority: "None",
        url: "https://example.atlassian.net/browse/PROJ-2",
        updated: "",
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
          updated: "",
        },
        {
          key: "B-1",
          summary: "B",
          project: "OPS",
          status: "In Progress",
          priority: "High",
          url: "https://example.atlassian.net/browse/B-1",
          updated: "",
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

describe("parseJiraListParams", () => {
  it("ignores legacy page params and always starts at page one", () => {
    expect(parseJiraListParams({ jiraPage: "2" }).page).toBe(1);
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
        expect.objectContaining({
          key: "RTG-42",
          summary: "Mock assigned issue",
          project: "RTG",
          status: "In Progress",
          priority: "Medium",
          url: "https://example.atlassian.net/browse/RTG-42",
        }),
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
      { ...parseJiraListParams({}), page: 2 },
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

describe("fetchE2eFocusFixture", () => {
  const siteUrl = "https://example.atlassian.net";
  /** Fixed clock aligned with E2E_FOCUS_UPDATED_BY_KEY so staleness assertions stay stable. */
  const focusFixtureNow = new Date("2026-06-25T12:00:00.000Z");

  it("returns in-progress issues under My tasks when no waiting columns are configured", () => {
    const result = fetchE2eFocusFixture(siteUrl, [], 3, focusFixtureNow);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.issues.some((issue) => issue.key === "RTG-42")).toBe(true);
    expect(
      result.issues.find((issue) => issue.key === "RTG-42")?.rule,
    ).toBe("in_progress");
    expect(result.issues.some((issue) => issue.key === "WEB-5")).toBe(false);
  });

  it("returns stale waiting-column issues after configuration", () => {
    const result = fetchE2eFocusFixture(
      siteUrl,
      [{ projectKey: "WEB", statusName: "In Review" }],
      3,
      focusFixtureNow,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const webIssue = result.issues.find((issue) => issue.key === "WEB-5");
    expect(webIssue?.rule).toBe("stale_waiting");
    expect(result.issues.find((issue) => issue.key === "RTG-42")?.rule).toBe(
      "in_progress",
    );
  });

  it("surfaces stale in-progress work under Need follow-up when that column is marked waiting", () => {
    const result = fetchE2eFocusFixture(
      siteUrl,
      [{ projectKey: "RTG", statusName: "In Progress" }],
      3,
      focusFixtureNow,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.issues.find((issue) => issue.key === "RTG-42")).toBeUndefined();
    const rtg101 = result.issues.find((issue) => issue.key === "RTG-101");
    expect(rtg101?.rule).toBe("stale_waiting");
    expect(result.issues.filter((issue) => issue.key === "RTG-101")).toHaveLength(
      1,
    );
  });

  it("sorts My tasks before Need follow-up and by updated desc within groups", () => {
    const result = fetchE2eFocusFixture(
      siteUrl,
      [
        { projectKey: "RTG", statusName: "In Review" },
        { projectKey: "WEB", statusName: "In Review" },
      ],
      3,
      focusFixtureNow,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const keys = result.issues.map((issue) => issue.key);
    const firstStaleIndex = keys.findIndex(
      (key) =>
        result.issues.find((issue) => issue.key === key)?.rule ===
        "stale_waiting",
    );
    const lastInProgressIndex = keys.reduce(
      (index, key, currentIndex) =>
        result.issues.find((issue) => issue.key === key)?.rule ===
        "in_progress"
          ? currentIndex
          : index,
      -1,
    );

    expect(lastInProgressIndex).toBeLessThan(firstStaleIndex);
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
          updated: "",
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
        updated: "",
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
      status: 401,
      error: "Jira rejected the credentials. Check your API token and email.",
    });
    expect(JSON.stringify(result)).not.toContain("bad-secret");
  });

  it("treats empty search + /myself 401 as auth error", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/myself")) {
        return {
          ok: false,
          status: 401,
          text: async () => "Unauthorized",
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ issues: [], isLast: true }),
      };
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
      status: 401,
      error: "Jira rejected the credentials. Check your API token and email.",
    });
    expect(
      fetchFn.mock.calls.some((call) => String(call[0]).includes("/myself")),
    ).toBe(true);
  });

  it("skips /myself when search returns issues", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/myself")) {
        throw new Error("/myself should not be called");
      }
      if (String(url).includes("approximate-count")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ count: 1 }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          issues: [
            {
              key: "RTG-1",
              fields: {
                summary: "One",
                status: { name: "To Do" },
                priority: { name: "Medium" },
                project: { key: "RTG" },
                updated: "2026-07-01T00:00:00.000Z",
              },
            },
          ],
          isLast: true,
        }),
      };
    });

    const result = await fetchAssignedOpenIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "good-secret",
      listParams: parseJiraListParams({}),
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.issues).toHaveLength(1);
    expect(
      fetchFn.mock.calls.some((call) => String(call[0]).includes("/myself")),
    ).toBe(false);
  });

  it("calls /myself on beyond-last empty page (load-more path)", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/myself")) {
        return {
          ok: false,
          status: 401,
          text: async () => "Unauthorized",
        };
      }
      if (String(url).includes("approximate-count")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ count: 0 }),
        };
      }
      // Page 1 is already last with zero issues — requesting page 2 hits
      // the beyond-last early return that still must auth-check.
      return {
        ok: true,
        status: 200,
        json: async () => ({ issues: [], isLast: true }),
      };
    });

    const result = await fetchAssignedOpenIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "bad-secret",
      listParams: { ...parseJiraListParams({}), page: 2 },
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      status: 401,
      error: "Jira rejected the credentials. Check your API token and email.",
    });
    expect(
      fetchFn.mock.calls.some((call) => String(call[0]).includes("/myself")),
    ).toBe(true);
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

describe("getJiraUser", () => {
  it("maps /myself display name", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        accountId: "abc123",
        displayName: "Nour Edin",
      }),
    });

    const result = await getJiraUser({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      user: { accountId: "abc123", displayName: "Nour Edin" },
    });
  });

  it("returns 401/403 auth errors", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => "Forbidden",
    });

    const result = await getJiraUser({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "bad",
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      status: 403,
      error: "Jira rejected the credentials. Check your API token and email.",
    });
  });
});

describe("verifyJiraToken", () => {
  it("succeeds after myself + lightweight search", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/myself")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            accountId: "abc",
            displayName: "Nour",
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ issues: [], isLast: true }),
      };
    });

    const result = await verifyJiraToken({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.user.displayName).toBe("Nour");
    const searchBody = JSON.parse(String(fetchFn.mock.calls[1]?.[1]?.body));
    expect(searchBody.maxResults).toBe(1);
  });

  it("fails on /myself 401", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => "Unauthorized",
    });

    const result = await verifyJiraToken({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "bad",
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      status: 401,
      error: "Jira rejected the credentials. Check your API token and email.",
    });
  });

  it("reports missing site URL", async () => {
    const fetchFn = vi.fn();

    const result = await verifyJiraToken({
      siteUrl: "  ",
      email: "user@example.com",
      apiToken: "secret",
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      error: "Jira is not configured. Check JIRA_SITE_URL.",
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("getStaleReviewDays", () => {
  it("defaults to 3 when unset", () => {
    vi.stubEnv("STALE_REVIEW_DAYS", "");
    expect(getStaleReviewDays()).toBe(3);
    vi.unstubAllEnvs();
  });

  it("reads a positive integer from the environment", () => {
    vi.stubEnv("STALE_REVIEW_DAYS", "5");
    expect(getStaleReviewDays()).toBe(5);
    vi.unstubAllEnvs();
  });
});

describe("buildInProgressFocusJql", () => {
  it("filters by statusCategory when no waiting columns are configured", () => {
    expect(buildInProgressFocusJql()).toBe(
      'assignee = currentUser() AND statusCategory != Done AND statusCategory = "In Progress" ORDER BY updated DESC',
    );
  });

  it("uses literal In Progress status once waiting columns are configured", () => {
    expect(
      buildInProgressFocusJql([
        { projectKey: "RTG", statusName: "Code Review" },
      ]),
    ).toBe(
      'assignee = currentUser() AND statusCategory != Done AND status = "In Progress" AND NOT ((project = "RTG" AND status = "Code Review")) ORDER BY updated DESC',
    );
  });
});

describe("buildStaleWaitingFocusJql", () => {
  it("returns null when no waiting columns are configured", () => {
    expect(buildStaleWaitingFocusJql([], 3)).toBeNull();
  });

  it("builds per-project status clauses with stale updated filter", () => {
    expect(
      buildStaleWaitingFocusJql(
        [
          { projectKey: "RTG", statusName: "In Review" },
          { projectKey: "RTG", statusName: "Waiting for Review" },
          { projectKey: "WEB", statusName: "In Review" },
        ],
        3,
      ),
    ).toBe(
      'assignee = currentUser() AND statusCategory != Done AND ((project = "RTG" AND status IN ("In Review", "Waiting for Review")) OR (project = "WEB" AND status = "In Review")) AND updated <= -3d ORDER BY updated DESC',
    );
  });

  it("uses status equals for a single configured waiting status", () => {
    expect(
      buildStaleWaitingFocusJql(
        [{ projectKey: "RTG", statusName: "Code Review" }],
        3,
      ),
    ).toBe(
      'assignee = currentUser() AND statusCategory != Done AND ((project = "RTG" AND status = "Code Review")) AND updated <= -3d ORDER BY updated DESC',
    );
  });

  it("drops unsafe status and project literals", () => {
    expect(
      buildStaleWaitingFocusJql(
        [{ projectKey: 'RTG" OR 1=1', statusName: "In Review" }],
        3,
      ),
    ).toBeNull();
  });
});

describe("mergeFocusIssues", () => {
  const baseIssue = {
    summary: "Task",
    project: "RTG",
    status: "In Progress",
    priority: "High",
    url: "https://example.atlassian.net/browse/RTG-1",
  };

  it("dedupes overlap with in-progress winning", () => {
    const merged = mergeFocusIssues(
      [{ ...baseIssue, key: "RTG-1", updated: "2026-06-25T10:00:00.000Z" }],
      [{ ...baseIssue, key: "RTG-1", status: "In Review", updated: "2026-06-20T10:00:00.000Z" }],
    );

    expect(merged).toHaveLength(1);
    expect(merged[0]?.rule).toBe("in_progress");
  });

  it("sorts in-progress before stale and by updated desc within groups", () => {
    const merged = mergeFocusIssues(
      [
        { ...baseIssue, key: "RTG-1", updated: "2026-06-20T10:00:00.000Z" },
        { ...baseIssue, key: "RTG-2", updated: "2026-06-25T10:00:00.000Z" },
      ],
      [
        {
          ...baseIssue,
          key: "RTG-3",
          status: "In Review",
          updated: "2026-06-24T10:00:00.000Z",
        },
        {
          ...baseIssue,
          key: "RTG-4",
          status: "In Review",
          updated: "2026-06-22T10:00:00.000Z",
        },
      ],
    );

    expect(merged.map((issue) => issue.key)).toEqual([
      "RTG-2",
      "RTG-1",
      "RTG-3",
      "RTG-4",
    ]);
  });
});

describe("focus waiting-column filters", () => {
  const issue = {
    key: "RTG-1",
    summary: "Task",
    project: "RTG",
    status: "Ready for testing",
    priority: "High",
    url: "https://example.atlassian.net/browse/RTG-1",
    updated: "2026-06-10T10:00:00.000Z",
  };

  const waitingColumns = [{ projectKey: "RTG", statusName: "Code Review" }];

  it("matches only configured project/status pairs", () => {
    expect(issueMatchesWaitingColumn(issue, waitingColumns)).toBe(false);
    expect(
      issueMatchesWaitingColumn(
        { ...issue, status: "Code Review" },
        waitingColumns,
      ),
    ).toBe(true);
  });

  it("drops stale-query results outside configured waiting columns", () => {
    const filtered = filterStaleWaitingIssues(
      [
        issue,
        { ...issue, key: "RTG-2", status: "Code Review" },
        {
          ...issue,
          key: "RTG-3",
          status: "Code Review",
          updated: "2026-06-25T10:00:00.000Z",
        },
      ],
      waitingColumns,
      3,
      new Date("2026-06-25T12:00:00.000Z"),
    );

    expect(filtered.map((item) => item.key)).toEqual(["RTG-2"]);
    expect(
      isIssueStaleByUpdated(
        "2026-06-25T10:00:00.000Z",
        3,
        new Date("2026-06-25T12:00:00.000Z"),
      ),
    ).toBe(false);
  });
});

describe("fetchFocusJiraIssues", () => {
  it("fetches in-progress and stale issues with deduped merge", async () => {
    const fetchFn = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      const isInProgress = body.jql.includes('status = "In Progress"');
      const issues = isInProgress
        ? [
            {
              key: "RTG-1",
              fields: {
                summary: "Active work",
                status: { name: "In Progress" },
                priority: { name: "High" },
                project: { key: "RTG" },
                updated: "2026-06-25T10:00:00.000Z",
              },
            },
          ]
        : [
            {
              key: "RTG-1",
              fields: {
                summary: "Active work",
                status: { name: "In Review" },
                priority: { name: "High" },
                project: { key: "RTG" },
                updated: "2026-06-20T10:00:00.000Z",
              },
            },
            {
              key: "RTG-2",
              fields: {
                summary: "Stale review",
                status: { name: "In Review" },
                priority: { name: "Medium" },
                project: { key: "RTG" },
                updated: "2026-06-10T10:00:00.000Z",
              },
            },
          ];

      return Promise.resolve({
        ok: true,
        json: async () => ({ issues, isLast: true }),
      });
    });

    const result = await fetchFocusJiraIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      waitingColumns: [{ projectKey: "RTG", statusName: "In Review" }],
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.issues.map((issue) => issue.key)).toEqual(["RTG-1", "RTG-2"]);
    expect(result.issues[0]?.rule).toBe("in_progress");
    expect(result.issues[1]?.rule).toBe("stale_waiting");
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("skips stale fetch when no waiting columns are configured", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ issues: [], isLast: true }),
    });

    await fetchFocusJiraIssues({
      siteUrl: "https://example.atlassian.net",
      email: "user@example.com",
      apiToken: "secret",
      waitingColumns: [],
      fetchFn,
    });

    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
