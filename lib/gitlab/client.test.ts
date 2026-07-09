import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildGitLabMergeRequestsQuery,
  deriveGitLabProjectPath,
  fetchGitLabFilterOptions,
  filterReviewerApprovals,
  getGitLabUser,
  listGitLabMergeRequests,
  mapGitLabMergeRequest,
  mergeRequestMatchesSearch,
  verifyGitLabToken,
} from "@/lib/gitlab/client";

const ORIGINAL_GITLAB_BASE_URL = process.env.GITLAB_BASE_URL;

beforeEach(() => {
  process.env.GITLAB_BASE_URL = "https://gitlab.example.com";
});

afterEach(() => {
  process.env.GITLAB_BASE_URL = ORIGINAL_GITLAB_BASE_URL;
  vi.restoreAllMocks();
});

function mrFixture(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: 101,
    iid: 7,
    title: "Fix login padding",
    state: "opened",
    draft: false,
    work_in_progress: false,
    updated_at: "2026-07-09T10:00:00Z",
    created_at: "2026-07-08T10:00:00Z",
    web_url: "https://gitlab.example.com/rtg/app/-/merge_requests/7",
    references: { full: "rtg/app!7" },
    author: { id: 2, name: "Ada Lovelace", username: "ada" },
    ...overrides,
  };
}

describe("GitLab MR mapper", () => {
  it("maps GitLab JSON to GitLabMergeRequest", () => {
    const mapped = mapGitLabMergeRequest(
      mrFixture(),
      "reviewer",
      "https://gitlab.example.com",
    );

    expect(mapped).toMatchObject({
      id: 101,
      iid: 7,
      title: "Fix login padding",
      projectPath: "rtg/app",
      authorName: "Ada Lovelace",
      queue: "reviewer",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-09T10:00:00Z",
      webUrl: "https://gitlab.example.com/rtg/app/-/merge_requests/7",
    });
  });

  it("derives project path from web_url when references.full is missing", () => {
    expect(
      deriveGitLabProjectPath({
        web_url: "https://gitlab.example.com/group/sub/project/-/merge_requests/3",
      }),
    ).toBe("group/sub/project");
  });

  it("builds webUrl from base URL when API omits web_url", () => {
    const mapped = mapGitLabMergeRequest(
      mrFixture({
        web_url: undefined,
        references: { full: "rtg/board!12" },
        iid: 12,
      }),
      "author",
      "https://gitlab.example.com",
    );

    expect(mapped?.webUrl).toBe(
      "https://gitlab.example.com/rtg/board/-/merge_requests/12",
    );
  });

  it("treats draft and work_in_progress as WIP", () => {
    const draft = mapGitLabMergeRequest(
      mrFixture({ draft: true }),
      "author",
      "https://gitlab.example.com",
    );
    const wip = mapGitLabMergeRequest(
      mrFixture({ work_in_progress: true, draft: false }),
      "author",
      "https://gitlab.example.com",
    );

    expect(draft?.isDraft).toBe(true);
    expect(draft?.isWip).toBe(true);
    expect(wip?.isWip).toBe(true);
  });
});

describe("GitLab search matching", () => {
  const sample = mapGitLabMergeRequest(
    mrFixture(),
    "reviewer",
    "https://gitlab.example.com",
  )!;

  it("matches title, !iid, and project!iid", () => {
    expect(mergeRequestMatchesSearch(sample, "login")).toBe(true);
    expect(mergeRequestMatchesSearch(sample, "!7")).toBe(true);
    expect(mergeRequestMatchesSearch(sample, "rtg/app!7")).toBe(true);
    expect(mergeRequestMatchesSearch(sample, "rtg/other!7")).toBe(false);
  });

  it("matches bare iid and suffix references for nested project paths", () => {
    const nested = mapGitLabMergeRequest(
      mrFixture({
        references: { full: "robustastudio/magento/features/recipe!1" },
        iid: 1,
      }),
      "reviewer",
      "https://gitlab.example.com",
    )!;

    expect(mergeRequestMatchesSearch(nested, "1")).toBe(true);
    expect(mergeRequestMatchesSearch(nested, "!1")).toBe(true);
    expect(mergeRequestMatchesSearch(nested, "recipe!1")).toBe(true);
    expect(
      mergeRequestMatchesSearch(nested, "features/recipe!1"),
    ).toBe(true);
    expect(
      mergeRequestMatchesSearch(nested, "robustastudio/magento/features/recipe!1"),
    ).toBe(true);
    expect(mergeRequestMatchesSearch(nested, "other/recipe!1")).toBe(false);
    expect(mergeRequestMatchesSearch(nested, "!11")).toBe(false);
  });

  it("matches substrings anywhere in the project path", () => {
    const backend = mapGitLabMergeRequest(
      mrFixture({
        references: { full: "robustastudio/techie/techie-backend!137" },
        iid: 137,
        title: "Update API handlers",
      }),
      "reviewer",
      "https://gitlab.example.com",
    )!;

    expect(mergeRequestMatchesSearch(backend, "backend")).toBe(true);
    expect(mergeRequestMatchesSearch(backend, "techie")).toBe(true);
    expect(mergeRequestMatchesSearch(backend, "robustastudio/techie")).toBe(
      true,
    );
    expect(mergeRequestMatchesSearch(backend, "frontend")).toBe(false);
  });
});

describe("GitLab query builder", () => {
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

  it("sanitizes search: strips control chars and does not forward !iid to API", () => {
    const withBang = buildGitLabMergeRequestsQuery({
      queue: "reviewer",
      userId: 1,
      page: 1,
      perPage: 25,
      search: "rtg/app!7",
    });
    expect(new URLSearchParams(withBang.slice(1)).get("search")).toBeNull();

    const withControl = buildGitLabMergeRequestsQuery({
      queue: "reviewer",
      userId: 1,
      page: 1,
      perPage: 25,
      search: "fix\u0000pad",
    });
    expect(new URLSearchParams(withControl.slice(1)).get("search")).toBe(
      "fixpad",
    );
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
});

describe("GitLab client requests", () => {
  it("uses GITLAB_BASE_URL and PRIVATE-TOKEN for getGitLabUser", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({
        id: 42,
        username: "nouredin",
        name: "Nouredin",
      }),
    });

    const result = await getGitLabUser({
      apiToken: "glpat-secret-token",
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      user: { id: 42, username: "nouredin", name: "Nouredin" },
    });
    expect(fetchFn).toHaveBeenCalledWith(
      "https://gitlab.example.com/api/v4/user",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          "PRIVATE-TOKEN": "glpat-secret-token",
          Accept: "application/json",
        }),
      }),
    );
  });

  it("lists reviewer queue with scope=reviews_for_me", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => [mrFixture({ id: 1, iid: 1 })],
    });

    const result = await listGitLabMergeRequests({
      apiToken: "token",
      userId: 42,
      queue: "reviewer",
      fetchFn,
    });

    expect(result.ok).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const url = String(fetchFn.mock.calls[0]?.[0]);
    expect(url.startsWith("https://gitlab.example.com/api/v4/merge_requests?")).toBe(
      true,
    );
    const params = new URL(url).searchParams;
    expect(params.get("scope")).toBe("reviews_for_me");
    expect(params.get("draft")).toBe("false");
    expect(params.get("state")).toBe("opened");
  });

  it("lists author queue with author_id", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => [mrFixture({ id: 2, iid: 2 })],
    });

    await listGitLabMergeRequests({
      apiToken: "token",
      userId: 99,
      queue: "author",
      fetchFn,
    });

    const params = new URL(String(fetchFn.mock.calls[0]?.[0])).searchParams;
    expect(params.get("author_id")).toBe("99");
    expect(params.get("approved")).toBe("no");
  });

  it("merges and dedupes reviewer + author queues for queue=all", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      const params = new URL(url).searchParams;
      if (params.get("scope") === "reviews_for_me") {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => [
            mrFixture({ id: 10, iid: 10, title: "Shared MR" }),
            mrFixture({ id: 11, iid: 11, title: "Review only" }),
          ],
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => [
          mrFixture({ id: 10, iid: 10, title: "Shared MR" }),
          mrFixture({ id: 12, iid: 12, title: "Author only" }),
        ],
      };
    });

    const result = await listGitLabMergeRequests({
      apiToken: "token",
      userId: 42,
      queue: "all",
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.totalCount).toBe(3);
    expect(result.mergeRequests.map((mr) => mr.id).sort()).toEqual([10, 11, 12]);
    expect(result.mergeRequests.find((mr) => mr.id === 10)?.queue).toBe(
      "reviewer",
    );
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("excludes MRs the user already approved when approved_by is present", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => [
        mrFixture({
          id: 1,
          iid: 1,
          title: "Needs review",
          approved_by: [],
        }),
        mrFixture({
          id: 2,
          iid: 2,
          title: "Already approved",
          approved_by: [{ user: { id: 42 } }],
        }),
      ],
    });

    const result = await listGitLabMergeRequests({
      apiToken: "token",
      userId: 42,
      queue: "reviewer",
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.mergeRequests).toHaveLength(1);
    expect(result.mergeRequests[0]?.id).toBe(1);
  });

  it("keeps reviewer matches when approved_by is missing", () => {
    const mapped = mapGitLabMergeRequest(
      mrFixture({ approved_by: undefined }),
      "reviewer",
      "https://gitlab.example.com",
    )!;
    expect(filterReviewerApprovals([mapped], 42)).toHaveLength(1);
  });

  it("applies project filter and search after merge", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      const params = new URL(url).searchParams;
      if (params.get("scope") === "reviews_for_me") {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => [
            mrFixture({
              id: 1,
              iid: 1,
              title: "Alpha",
              references: { full: "rtg/app!1" },
              web_url: "https://gitlab.example.com/rtg/app/-/merge_requests/1",
            }),
          ],
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => [
          mrFixture({
            id: 2,
            iid: 2,
            title: "Beta",
            references: { full: "rtg/other!2" },
            web_url: "https://gitlab.example.com/rtg/other/-/merge_requests/2",
          }),
        ],
      };
    });

    const result = await listGitLabMergeRequests({
      apiToken: "token",
      userId: 42,
      queue: "all",
      filters: { projectPath: "rtg/app" },
      search: "!1",
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.mergeRequests).toHaveLength(1);
    expect(result.mergeRequests[0]?.projectPath).toBe("rtg/app");
  });

  it("returns distinct project paths from both queues", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      const params = new URL(url).searchParams;
      if (params.get("scope") === "reviews_for_me") {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => [
            mrFixture({
              id: 1,
              references: { full: "rtg/app!1" },
              web_url: "https://gitlab.example.com/rtg/app/-/merge_requests/1",
            }),
          ],
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => [
          mrFixture({
            id: 2,
            references: { full: "rtg/board!2" },
            web_url: "https://gitlab.example.com/rtg/board/-/merge_requests/2",
          }),
        ],
      };
    });

    const result = await fetchGitLabFilterOptions({
      apiToken: "token",
      userId: 42,
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      projectPaths: ["rtg/app", "rtg/board"],
    });
  });

  it("returns auth error without leaking the token", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => "invalid token glpat-secret-token",
    });

    const result = await getGitLabUser({
      apiToken: "glpat-secret-token",
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      status: 401,
      error: "GitLab rejected the API token. Check your token in Integrations.",
    });
    expect(JSON.stringify(result)).not.toContain("glpat-secret-token");
  });

  it("reports missing GITLAB_BASE_URL", async () => {
    delete process.env.GITLAB_BASE_URL;

    const result = await getGitLabUser({
      apiToken: "token",
      fetchFn: vi.fn(),
    });

    expect(result).toEqual({
      ok: false,
      error: "GitLab is not configured. Check GITLAB_BASE_URL.",
    });
  });

  it("strips trailing slash from base URL when building request URLs", async () => {
    process.env.GITLAB_BASE_URL = "https://gitlab.example.com/";
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ id: 1, username: "u", name: "U" }),
    });

    await getGitLabUser({ apiToken: "token", fetchFn });

    expect(fetchFn).toHaveBeenCalledWith(
      "https://gitlab.example.com/api/v4/user",
      expect.any(Object),
    );
  });

  it("verifyGitLabToken calls /user then a lightweight MR list", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          id: 42,
          username: "nouredin",
          name: "Nouredin",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => [],
      });

    const result = await verifyGitLabToken({
      apiToken: "glpat-secret-token",
      fetchFn,
    });

    expect(result).toEqual({
      ok: true,
      user: { id: 42, username: "nouredin", name: "Nouredin" },
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn.mock.calls[0]?.[0]).toBe(
      "https://gitlab.example.com/api/v4/user",
    );
    expect(String(fetchFn.mock.calls[1]?.[0])).toBe(
      "https://gitlab.example.com/api/v4/merge_requests?per_page=1&state=opened&draft=false",
    );
  });

  it("verifyGitLabToken reports missing read_api when MR list is forbidden", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({
          id: 42,
          username: "nouredin",
          name: "Nouredin",
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
      });

    const result = await verifyGitLabToken({
      apiToken: "glpat-secret-token",
      fetchFn,
    });

    expect(result).toEqual({
      ok: false,
      status: 403,
      error:
        "GitLab token can read your profile but cannot list merge requests. Ensure the read_api scope is granted.",
    });
    expect(JSON.stringify(result)).not.toContain("glpat-secret-token");
  });
});
