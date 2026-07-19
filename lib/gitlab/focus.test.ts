import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchFocusGitLabMergeRequests,
  filterFocusReviewerCandidates,
  filterFocusStaleOwnedCandidates,
  mapFocusGitLabCandidateFromApi,
  mapFocusGitLabMergeRequests,
} from "@/lib/gitlab/focus";

const ORIGINAL_GITLAB_BASE_URL = process.env.GITLAB_BASE_URL;
const BASE_URL = "https://gitlab.example.com";
const NOW = new Date("2026-07-12T12:00:00.000Z");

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

function candidate(
  overrides: Partial<{
    id: number;
    iid: number;
    title: string;
    projectPath: string;
    updatedAt: string;
    state: string;
    isDraft: boolean;
    isWip: boolean;
  }> = {},
) {
  return {
    id: 101,
    iid: 7,
    title: "Fix login padding",
    projectPath: "rtg/app",
    webUrl: "https://gitlab.example.com/rtg/app/-/merge_requests/7",
    authorName: "Ada Lovelace",
    isDraft: false,
    isWip: false,
    updatedAt: "2026-07-09T10:00:00Z",
    state: "opened",
    ...overrides,
  };
}

beforeEach(() => {
  process.env.GITLAB_BASE_URL = BASE_URL;
});

afterEach(() => {
  process.env.GITLAB_BASE_URL = ORIGINAL_GITLAB_BASE_URL;
  vi.restoreAllMocks();
});

describe("filterFocusReviewerCandidates", () => {
  it("keeps opened non-draft MRs", () => {
    const filtered = filterFocusReviewerCandidates([
      candidate(),
      candidate({ id: 102, iid: 8, isDraft: true }),
      candidate({ id: 103, iid: 9, isWip: true }),
      candidate({ id: 104, iid: 10, state: "merged" }),
    ]);

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.iid).toBe(7);
  });
});

describe("filterFocusStaleOwnedCandidates", () => {
  it("keeps only opened non-draft MRs older than staleDays", () => {
    const filtered = filterFocusStaleOwnedCandidates(
      [
        candidate({ updatedAt: "2026-07-01T10:00:00Z" }),
        candidate({
          id: 102,
          iid: 8,
          updatedAt: "2026-07-11T10:00:00Z",
        }),
        candidate({ id: 103, iid: 9, isDraft: true }),
      ],
      3,
      NOW,
    );

    expect(filtered.map((mr) => mr.iid)).toEqual([7]);
  });
});

describe("mapFocusGitLabMergeRequests", () => {
  it("tags reviewer rule and stable externalId", () => {
    const mapped = mapFocusGitLabMergeRequests([candidate()], "reviewer");

    expect(mapped[0]).toMatchObject({
      externalId: "rtg/app!7",
      rule: "reviewer",
    });
  });

  it("tags stale_owned_awaiting rule", () => {
    const mapped = mapFocusGitLabMergeRequests(
      [candidate({ updatedAt: "2026-07-01T10:00:00Z" })],
      "stale_owned_awaiting",
    );

    expect(mapped[0]?.rule).toBe("stale_owned_awaiting");
    expect(mapped[0]?.externalId).toBe("rtg/app!7");
  });
});

describe("fetchFocusGitLabMergeRequests", () => {
  it("fetches reviewer and author queues with Phase 9 semantics", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      const params = new URL(url).searchParams;
      if (params.get("scope") === "reviews_for_me") {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => [
            mrFixture({ id: 1, iid: 1, title: "Needs my review" }),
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
            title: "Stale owned",
            updated_at: "2026-07-01T10:00:00Z",
          }),
          mrFixture({
            id: 3,
            iid: 3,
            title: "Recent owned",
            updated_at: "2026-07-11T10:00:00Z",
          }),
        ],
      };
    });

    const result = await fetchFocusGitLabMergeRequests({
      apiToken: "token",
      userId: 42,
      staleDays: 3,
      now: NOW,
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.mergeRequests).toHaveLength(2);
    expect(result.mergeRequests.map((mr) => mr.rule)).toEqual([
      "reviewer",
      "stale_owned_awaiting",
    ]);
    expect(result.mergeRequests.map((mr) => mr.externalId)).toEqual([
      "rtg/app!1",
      "rtg/app!2",
    ]);

    const reviewerUrl = String(fetchFn.mock.calls[0]?.[0]);
    const authorUrl = String(fetchFn.mock.calls[1]?.[0]);
    expect(new URL(reviewerUrl).searchParams.get("scope")).toBe("reviews_for_me");
    expect(new URL(reviewerUrl).searchParams.get("draft")).toBe("false");
    expect(new URL(reviewerUrl).searchParams.get("state")).toBe("opened");
    expect(new URL(authorUrl).searchParams.get("author_id")).toBe("42");
    expect(new URL(authorUrl).searchParams.get("approved")).toBe("no");
  });

  it("excludes reviewer MRs the user already approved", async () => {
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
              approved_by: [],
            }),
            mrFixture({
              id: 2,
              iid: 2,
              approved_by: [{ user: { id: 42 } }],
            }),
          ],
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => [],
      };
    });

    const result = await fetchFocusGitLabMergeRequests({
      apiToken: "token",
      userId: 42,
      staleDays: 3,
      now: NOW,
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.mergeRequests).toHaveLength(1);
    expect(result.mergeRequests[0]?.rule).toBe("reviewer");
    expect(result.mergeRequests[0]?.iid).toBe(1);
  });

  it("excludes draft reviewer MRs from focus results", async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      const params = new URL(url).searchParams;
      if (params.get("scope") === "reviews_for_me") {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => [
            mrFixture({ id: 1, iid: 1, draft: true }),
            mrFixture({ id: 2, iid: 2, draft: false }),
          ],
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => [],
      };
    });

    const result = await fetchFocusGitLabMergeRequests({
      apiToken: "token",
      userId: 42,
      staleDays: 3,
      now: NOW,
      fetchFn,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.mergeRequests).toHaveLength(1);
    expect(result.mergeRequests[0]?.iid).toBe(2);
  });

  it("returns reviewer queue errors when reviewer fetch fails", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers(),
      json: async () => ({}),
    });

    const result = await fetchFocusGitLabMergeRequests({
      apiToken: "bad-token",
      userId: 42,
      fetchFn,
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.error).toContain("GitLab rejected the API token");
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
});

describe("mapFocusGitLabCandidateFromApi", () => {
  it("maps API fixtures to focus candidates", () => {
    const mapped = mapFocusGitLabCandidateFromApi(
      mrFixture(),
      "reviewer",
      BASE_URL,
    );

    expect(mapped).toMatchObject({
      projectPath: "rtg/app",
      state: "opened",
      isDraft: false,
    });
  });
});
