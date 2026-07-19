import { describe, expect, it } from "vitest";
import { GITLAB_PAGE_SIZE } from "@/lib/gitlab-list-params";
import {
  fetchE2eFocusGitLabFixture,
  fetchE2eGitLabFilterOptions,
  fetchE2eGitLabFixture,
  isE2eGitLabMockRequest,
} from "@/lib/gitlab/e2e-mock";
import { parseGitLabListParams } from "@/lib/gitlab-list-params";

const BASE_URL = "https://gitlab.example.com";

describe("isE2eGitLabMockRequest", () => {
  it("accepts header value 1 outside production", () => {
    expect(isE2eGitLabMockRequest("1")).toBe(true);
    expect(isE2eGitLabMockRequest("0")).toBe(false);
    expect(isE2eGitLabMockRequest(null)).toBe(false);
  });
});

describe("fetchE2eGitLabFixture", () => {
  it("returns paginated merge requests with distinct project paths", () => {
    const result = fetchE2eGitLabFixture(
      BASE_URL,
      parseGitLabListParams({}),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.mergeRequests.length).toBe(GITLAB_PAGE_SIZE);
    expect(result.totalCount).toBeGreaterThan(GITLAB_PAGE_SIZE);
    expect(result.isLast).toBe(false);

    const filterOptions = fetchE2eGitLabFilterOptions(BASE_URL);
    expect(filterOptions.ok).toBe(true);
    if (filterOptions.ok) {
      expect(filterOptions.projectPaths).toEqual([
        "ops/infra",
        "rtg/app",
        "rtg/focus",
        "web/landing",
      ]);
    }
  });

  it("filters by queue, search, and project path", () => {
    const reviewerOnly = fetchE2eGitLabFixture(
      BASE_URL,
      parseGitLabListParams({ gitlabQueue: "author" }),
    );
    expect(reviewerOnly.ok).toBe(true);
    if (reviewerOnly.ok) {
      expect(
        reviewerOnly.mergeRequests.every((mr) => mr.queue === "author"),
      ).toBe(true);
    }

    const searched = fetchE2eGitLabFixture(
      BASE_URL,
      parseGitLabListParams({ gitlabSearch: "rtg/app!42" }),
    );
    expect(searched.ok).toBe(true);
    if (searched.ok) {
      expect(searched.mergeRequests).toHaveLength(1);
      expect(searched.mergeRequests[0]?.iid).toBe(42);
    }

    const pathSubstring = fetchE2eGitLabFixture(
      BASE_URL,
      parseGitLabListParams({ gitlabSearch: "infra" }),
    );
    expect(pathSubstring.ok).toBe(true);
    if (pathSubstring.ok) {
      expect(pathSubstring.mergeRequests.length).toBeGreaterThan(0);
      expect(
        pathSubstring.mergeRequests.every((mr) =>
          mr.projectPath.includes("infra"),
        ),
      ).toBe(true);
    }

    const bareIid = fetchE2eGitLabFixture(
      BASE_URL,
      parseGitLabListParams({ gitlabSearch: "42" }),
    );
    expect(bareIid.ok).toBe(true);
    if (bareIid.ok) {
      expect(bareIid.mergeRequests).toHaveLength(1);
      expect(bareIid.mergeRequests[0]?.iid).toBe(42);
    }

    const projectFiltered = fetchE2eGitLabFixture(
      BASE_URL,
      parseGitLabListParams({ gitlabProject: "ops/infra" }),
    );
    expect(projectFiltered.ok).toBe(true);
    if (projectFiltered.ok) {
      expect(
        projectFiltered.mergeRequests.every((mr) => mr.projectPath === "ops/infra"),
      ).toBe(true);
    }
  });

  it("returns page 2 for load-more scenarios", () => {
    const pageTwo = fetchE2eGitLabFixture(BASE_URL, {
      ...parseGitLabListParams({}),
      page: 2,
    });

    expect(pageTwo.ok).toBe(true);
    if (pageTwo.ok) {
      expect(pageTwo.page).toBe(2);
      expect(pageTwo.mergeRequests.length).toBeGreaterThan(0);
    }
  });
});

describe("fetchE2eFocusGitLabFixture", () => {
  it("returns reviewer and stale owned MRs while excluding recent owned and draft", () => {
    const result = fetchE2eFocusGitLabFixture(BASE_URL, 3);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.mergeRequests.map((mr) => mr.externalId)).toEqual([
      "rtg/focus!601",
      "rtg/focus!602",
    ]);
    expect(result.mergeRequests.map((mr) => mr.rule)).toEqual([
      "reviewer",
      "stale_owned_awaiting",
    ]);
  });
});
