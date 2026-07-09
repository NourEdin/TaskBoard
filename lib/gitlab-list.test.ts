import { describe, expect, it } from "vitest";
import {
  applyGitLabListQueryToSearchParams,
  buildGitLabListQuery,
  capGitLabSearchTerm,
  hasActiveGitLabListFilters,
  MAX_GITLAB_SEARCH_LENGTH,
  parseGitLabListParams,
  sanitizeGitLabListParams,
} from "@/lib/gitlab-list-params";
import {
  buildGitLabListFetchArgs,
  buildGitLabMergeRequestsQuery,
} from "@/lib/gitlab-list-query";

describe("parseGitLabListParams", () => {
  it("returns defaults when search params are empty", () => {
    expect(parseGitLabListParams({})).toEqual({
      search: "",
      queue: "all",
      filters: {},
      sort: { field: "updated", direction: "desc" },
      page: 1,
    });
  });

  it("parses filters, queue, sort, and state from URL params", () => {
    expect(
      parseGitLabListParams({
        gitlabSearch: " RTG-42 ",
        gitlabProject: "rtg/app",
        gitlabQueue: "reviewer",
        gitlabState: "wip",
        gitlabSort: "title",
        gitlabOrder: "asc",
      }),
    ).toEqual({
      search: "RTG-42",
      queue: "reviewer",
      filters: {
        projectPath: "rtg/app",
        state: "wip",
      },
      sort: { field: "title", direction: "asc" },
      page: 1,
    });
  });

  it("ignores invalid filter, queue, and sort values", () => {
    expect(
      parseGitLabListParams({
        gitlabProject: "\u0000bad",
        gitlabQueue: "maintainer",
        gitlabState: "merged",
        gitlabSort: "id",
        gitlabOrder: "up",
      }),
    ).toEqual({
      search: "",
      queue: "all",
      filters: {},
      sort: { field: "updated", direction: "desc" },
      page: 1,
    });
  });

  it("always starts at page one from URL params", () => {
    expect(parseGitLabListParams({ gitlabPage: "2" }).page).toBe(1);
  });

  it("caps oversized search terms and strips control characters", () => {
    const oversized = "a".repeat(MAX_GITLAB_SEARCH_LENGTH + 50);
    expect(parseGitLabListParams({ gitlabSearch: oversized }).search).toHaveLength(
      MAX_GITLAB_SEARCH_LENGTH,
    );
    expect(capGitLabSearchTerm(` fix\u0000pad `)).toBe("fixpad");
  });
});

describe("sanitizeGitLabListParams", () => {
  it("re-validates sort, filters, queue, and search from client input", () => {
    const oversized = "x".repeat(MAX_GITLAB_SEARCH_LENGTH + 10);

    expect(
      sanitizeGitLabListParams(
        {
          search: oversized,
          queue: "invalid" as never,
          filters: {
            projectPath: "\u0000bad",
            state: "merged" as never,
          },
          sort: { field: "id" as never, direction: "up" as never },
          page: -1,
        },
        { page: 2 },
      ),
    ).toEqual({
      search: "x".repeat(MAX_GITLAB_SEARCH_LENGTH),
      queue: "all",
      filters: {},
      sort: { field: "updated", direction: "desc" },
      page: 2,
    });
  });

  it("preserves valid list params", () => {
    const params = parseGitLabListParams({
      gitlabSearch: "bug",
      gitlabProject: "rtg/app",
      gitlabQueue: "author",
      gitlabState: "opened",
      gitlabSort: "created",
      gitlabOrder: "asc",
    });

    expect(sanitizeGitLabListParams(params, { page: 3 })).toEqual({
      ...params,
      page: 3,
    });
  });
});

describe("buildGitLabListQuery", () => {
  it("omits default queue and sort values", () => {
    expect(buildGitLabListQuery(parseGitLabListParams({}))).toBe("");
  });

  it("serializes active filters and non-default sort", () => {
    const query = buildGitLabListQuery(
      parseGitLabListParams({
        gitlabSearch: "bug",
        gitlabProject: "rtg/app",
        gitlabQueue: "reviewer",
        gitlabState: "opened",
        gitlabSort: "title",
        gitlabOrder: "asc",
      }),
    );

    expect(query).toBe(
      "?gitlabSearch=bug&gitlabProject=rtg%2Fapp&gitlabQueue=reviewer&gitlabState=opened&gitlabSort=title&gitlabOrder=asc",
    );
  });

  it("clears queue and state filters when overrides pass empty strings", () => {
    const params = parseGitLabListParams({
      gitlabQueue: "author",
      gitlabState: "wip",
    });

    expect(buildGitLabListQuery(params, { queue: "", state: "" })).toBe("");
  });

  it("resets sort via overrides for toolbar navigation", () => {
    const params = parseGitLabListParams({
      gitlabSort: "title",
      gitlabOrder: "asc",
    });

    expect(
      buildGitLabListQuery(params, {
        sortField: "updated",
        sortOrder: "desc",
      }),
    ).toBe("");
  });
});

describe("hasActiveGitLabListFilters", () => {
  it("detects when any filter is active", () => {
    expect(hasActiveGitLabListFilters(parseGitLabListParams({}))).toBe(false);
    expect(
      hasActiveGitLabListFilters(parseGitLabListParams({ gitlabSearch: "x" })),
    ).toBe(true);
    expect(
      hasActiveGitLabListFilters(
        parseGitLabListParams({ gitlabQueue: "reviewer" }),
      ),
    ).toBe(true);
    expect(
      hasActiveGitLabListFilters(
        parseGitLabListParams({ gitlabState: "wip" }),
      ),
    ).toBe(true);
  });
});

describe("applyGitLabListQueryToSearchParams", () => {
  it("preserves unrelated params while replacing GitLab list keys", () => {
    const current = new URLSearchParams("focus=1&gitlabSearch=old&jiraSearch=x");
    const params = parseGitLabListParams({
      gitlabSearch: "new",
      gitlabQueue: "author",
    });

    const result = applyGitLabListQueryToSearchParams(current, params);
    const next = new URLSearchParams(result.replace(/^\?/, ""));

    expect(next.get("focus")).toBe("1");
    expect(next.get("jiraSearch")).toBe("x");
    expect(next.get("gitlabSearch")).toBe("new");
    expect(next.get("gitlabQueue")).toBe("author");
  });
});

describe("buildGitLabListFetchArgs", () => {
  it("maps list params to client fetch arguments", () => {
    expect(
      buildGitLabListFetchArgs({
        search: "bug",
        queue: "reviewer",
        filters: {
          projectPath: "rtg/app",
          state: "opened",
        },
        sort: { field: "created", direction: "asc" },
        page: 2,
      }),
    ).toEqual({
      queue: "reviewer",
      filters: {
        projectPath: "rtg/app",
        state: "opened",
      },
      search: "bug",
      sort: { field: "created", direction: "asc" },
      page: 2,
      perPage: 25,
    });
  });

  it("omits empty search from fetch args", () => {
    expect(
      buildGitLabListFetchArgs(parseGitLabListParams({})).search,
    ).toBeUndefined();
  });
});

describe("buildGitLabMergeRequestsQuery", () => {
  it("maps reviewer queue to scope=reviews_for_me and excludes drafts", () => {
    const query = buildGitLabMergeRequestsQuery({
      queue: "reviewer",
      userId: 42,
      page: 1,
      perPage: 25,
    });
    const params = new URLSearchParams(query.slice(1));

    expect(params.get("scope")).toBe("reviews_for_me");
    expect(params.get("state")).toBe("opened");
    expect(params.get("draft")).toBe("false");
    expect(params.get("author_id")).toBeNull();
    expect(params.get("per_page")).toBe("25");
  });

  it("maps author queue to author_id and approved=no", () => {
    const query = buildGitLabMergeRequestsQuery({
      queue: "author",
      userId: 42,
      page: 2,
      perPage: 25,
      sort: { field: "created", direction: "asc" },
    });
    const params = new URLSearchParams(query.slice(1));

    expect(params.get("author_id")).toBe("42");
    expect(params.get("approved")).toBe("no");
    expect(params.get("scope")).toBeNull();
    expect(params.get("order_by")).toBe("created_at");
    expect(params.get("sort")).toBe("asc");
    expect(params.get("page")).toBe("2");
  });

  it("does not forward !iid or numeric-only search to the API", () => {
    const withBang = buildGitLabMergeRequestsQuery({
      queue: "reviewer",
      userId: 1,
      page: 1,
      perPage: 25,
      search: "rtg/app!7",
    });
    expect(new URLSearchParams(withBang.slice(1)).get("search")).toBeNull();

    const numeric = buildGitLabMergeRequestsQuery({
      queue: "reviewer",
      userId: 1,
      page: 1,
      perPage: 25,
      search: "42",
    });
    expect(new URLSearchParams(numeric.slice(1)).get("search")).toBeNull();
  });

  it("falls back to updated_at desc for invalid sort values", () => {
    const query = buildGitLabMergeRequestsQuery({
      queue: "reviewer",
      userId: 1,
      page: 1,
      perPage: 25,
      sort: {
        field: "not-a-field" as "updated",
        direction: "sideways" as "desc",
      },
    });
    const params = new URLSearchParams(query.slice(1));
    expect(params.get("order_by")).toBe("updated_at");
    expect(params.get("sort")).toBe("desc");
  });

  it("omits order_by for project and title sorts (client-side only)", () => {
    const query = buildGitLabMergeRequestsQuery({
      queue: "reviewer",
      userId: 1,
      page: 1,
      perPage: 25,
      sort: { field: "project", direction: "asc" },
    });
    const params = new URLSearchParams(query.slice(1));
    expect(params.get("order_by")).toBeNull();
    expect(params.get("sort")).toBeNull();
  });
});
