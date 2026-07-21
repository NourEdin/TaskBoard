import {
  getStaleReviewDays,
  mapToFocusGitLabMergeRequest,
  type FocusGitLabMergeRequest,
} from "@/lib/focus";
import {
  filterFocusReviewerCandidates,
  filterFocusStaleOwnedCandidates,
  type FocusGitLabCandidate,
  type FocusGitLabFetchResult,
} from "@/lib/gitlab/focus";
import {
  mergeRequestMatchesSearch,
  type GitLabFilterOptionsResult,
  type GitLabMergeRequest,
  type GitLabMergeRequestsResult,
  type GitLabUserResult,
} from "@/lib/gitlab/client";
import {
  GITLAB_PAGE_SIZE,
  capGitLabSearchTerm,
  normalizeGitLabSort,
  sanitizeGitLabProjectPath,
  type GitLabListFilters,
  type GitLabListParams,
  type GitLabSortDirection,
  type GitLabSortField,
} from "@/lib/gitlab-list-params";

/** Playwright E2E sends this header; ignored in production. */
export const E2E_GITLAB_MOCK_HEADER = "x-playwright-gitlab-mock";

/** Playwright E2E: force GitLab auth-failure fixture (with mock header). */
export const E2E_GITLAB_AUTH_FAIL_HEADER = "x-playwright-gitlab-auth-fail";

export const E2E_GITLAB_USER = {
  id: 9001,
  username: "e2e-gitlab",
  name: "E2E GitLab User",
} as const;

type E2eMergeRequestFixture = GitLabMergeRequest & {
  createdAt: string;
};

function buildWebUrl(baseUrl: string, projectPath: string, iid: number): string {
  const normalized = baseUrl.replace(/\/+$/, "");
  return `${normalized}/${projectPath}/-/merge_requests/${iid}`;
}

function buildE2eMergeRequestFixtures(baseUrl: string): E2eMergeRequestFixture[] {
  const fixtures: E2eMergeRequestFixture[] = [
    {
      id: 1,
      iid: 101,
      title: "Add GitLab section to dashboard",
      projectPath: "rtg/app",
      authorName: "Alice Dev",
      queue: "reviewer",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-09T12:00:00.000Z",
      createdAt: "2026-07-08T09:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/app", 101),
    },
    {
      id: 2,
      iid: 42,
      title: "Kimai mapping for GitLab projects",
      projectPath: "rtg/app",
      authorName: "Bob Reviewer",
      queue: "reviewer",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-08T15:30:00.000Z",
      createdAt: "2026-07-07T11:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/app", 42),
    },
    {
      id: 3,
      iid: 102,
      title: "WIP: refactor MR list toolbar",
      projectPath: "rtg/app",
      authorName: "Carol Author",
      queue: "reviewer",
      state: "opened",
      isDraft: true,
      isWip: true,
      updatedAt: "2026-07-07T08:00:00.000Z",
      createdAt: "2026-07-06T14:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/app", 102),
    },
    {
      id: 4,
      iid: 10,
      title: "Rotate deploy credentials",
      projectPath: "ops/infra",
      authorName: "Dan Ops",
      queue: "reviewer",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-06T18:00:00.000Z",
      createdAt: "2026-07-05T10:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "ops/infra", 10),
    },
    {
      id: 5,
      iid: 5,
      title: "Landing page polish",
      projectPath: "web/landing",
      authorName: "Eve Web",
      queue: "reviewer",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-05T16:00:00.000Z",
      createdAt: "2026-07-04T12:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "web/landing", 5),
    },
    {
      id: 10,
      iid: 15,
      title: "Fix deploy pipeline timeout",
      projectPath: "ops/infra",
      authorName: "E2E GitLab User",
      queue: "author",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-09T10:00:00.000Z",
      createdAt: "2026-07-08T08:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "ops/infra", 15),
    },
    {
      id: 11,
      iid: 22,
      title: "Update README for GitLab integration",
      projectPath: "rtg/app",
      authorName: "E2E GitLab User",
      queue: "author",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-08T11:00:00.000Z",
      createdAt: "2026-07-07T09:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/app", 22),
    },
    {
      id: 12,
      iid: 8,
      title: "Draft hero section copy",
      projectPath: "web/landing",
      authorName: "E2E GitLab User",
      queue: "author",
      state: "opened",
      isDraft: true,
      isWip: true,
      updatedAt: "2026-07-07T13:00:00.000Z",
      createdAt: "2026-07-06T11:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "web/landing", 8),
    },
    {
      id: 50,
      iid: 50,
      title: "Shared MR in reviewer and author queues",
      projectPath: "rtg/app",
      authorName: "E2E GitLab User",
      queue: "author",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-04T09:00:00.000Z",
      createdAt: "2026-07-03T09:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/app", 50),
    },
  ];

  fixtures.push({
    id: 50,
    iid: 50,
    title: "Shared MR in reviewer and author queues",
    projectPath: "rtg/app",
    authorName: "E2E GitLab User",
    queue: "reviewer",
    state: "opened",
    isDraft: false,
    isWip: false,
    updatedAt: "2026-07-04T09:00:00.000Z",
    createdAt: "2026-07-03T09:00:00.000Z",
    webUrl: buildWebUrl(baseUrl, "rtg/app", 50),
  });

  const paginationLabels = [
    "alpha",
    "beta",
    "gamma",
    "delta",
    "epsilon",
    "zeta",
    "eta",
    "theta",
    "iota",
    "kappa",
    "lambda",
    "mu",
    "nu",
    "xi",
    "omicron",
    "pi",
    "rho",
    "sigma",
    "tau",
    "upsilon",
    "phi",
    "chi",
    "psi",
    "omega",
    "pagination-a",
    "pagination-b",
    "pagination-c",
    "pagination-d",
    "pagination-e",
    "pagination-f",
  ];

  for (let index = 0; index < paginationLabels.length; index += 1) {
    const label = paginationLabels[index];
    const projectPath =
      index % 3 === 0 ? "web/landing" : index % 3 === 1 ? "ops/infra" : "rtg/app";
    const queue: "reviewer" | "author" = index % 2 === 0 ? "reviewer" : "author";
    const iid = 200 + index;
    const id = 100 + index;
    const day = String((index % 28) + 1).padStart(2, "0");

    fixtures.push({
      id,
      iid,
      title: `Pagination fixture ${label}`,
      projectPath,
      authorName: queue === "author" ? "E2E GitLab User" : "Fixture Author",
      queue,
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: `2026-06-${day}T${String(10 + (index % 8)).padStart(2, "0")}:00:00.000Z`,
      createdAt: `2026-06-${day}T08:00:00.000Z`,
      webUrl: buildWebUrl(baseUrl, projectPath, iid),
    });
  }

  fixtures.push(...buildE2eFocusGitLabMergeRequestFixtures(baseUrl));

  return fixtures;
}

export function isE2eGitLabMockRequest(headerValue: string | null): boolean {
  return (
    process.env.NODE_ENV !== "production" && headerValue?.trim() === "1"
  );
}

export function isE2eGitLabAuthFailRequest(headerValue: string | null): boolean {
  return (
    process.env.NODE_ENV !== "production" && headerValue?.trim() === "1"
  );
}

export function fetchE2eGitLabAuthFailure(): GitLabUserResult {
  return {
    ok: false,
    status: 401,
    error: "GitLab rejected the API token. Check your token in Integrations.",
  };
}

export function getE2eGitLabUser(): GitLabUserResult {
  return {
    ok: true,
    user: { ...E2E_GITLAB_USER },
  };
}

export function verifyE2eGitLabToken(authFail = false): GitLabUserResult {
  if (authFail) {
    return fetchE2eGitLabAuthFailure();
  }
  return getE2eGitLabUser();
}

function mergeRequestMatchesFilters(
  mr: GitLabMergeRequest,
  filters?: GitLabListFilters,
): boolean {
  const projectPath = sanitizeGitLabProjectPath(filters?.projectPath);
  if (projectPath && mr.projectPath !== projectPath) {
    return false;
  }

  if (filters?.state === "wip") {
    return mr.isWip || mr.isDraft;
  }
  if (filters?.state === "opened") {
    return !mr.isWip && !mr.isDraft;
  }

  // Default matches GitLab API draft=false — non-draft MRs only.
  return !mr.isWip && !mr.isDraft;
}

function compareMergeRequests(
  a: E2eMergeRequestFixture,
  b: E2eMergeRequestFixture,
  field: GitLabSortField,
  direction: GitLabSortDirection,
): number {
  const dir = direction === "asc" ? 1 : -1;
  let cmp = 0;
  switch (field) {
    case "title":
      cmp = a.title.localeCompare(b.title);
      break;
    case "project":
      cmp = a.projectPath.localeCompare(b.projectPath);
      break;
    case "created":
      cmp = a.createdAt.localeCompare(b.createdAt);
      break;
    case "updated":
    default:
      cmp = a.updatedAt.localeCompare(b.updatedAt);
      break;
  }
  if (cmp !== 0) {
    return cmp * dir;
  }
  return (a.id - b.id) * dir;
}

function dedupeMergeRequests(
  mergeRequests: E2eMergeRequestFixture[],
): E2eMergeRequestFixture[] {
  const byId = new Map<number, E2eMergeRequestFixture>();
  for (const mr of mergeRequests) {
    const existing = byId.get(mr.id);
    if (!existing) {
      byId.set(mr.id, mr);
      continue;
    }
    if (existing.queue === "author" && mr.queue === "reviewer") {
      byId.set(mr.id, mr);
    }
  }
  return [...byId.values()];
}

function filterByQueue(
  mergeRequests: E2eMergeRequestFixture[],
  queue: GitLabListParams["queue"],
): E2eMergeRequestFixture[] {
  if (queue === "all") {
    return dedupeMergeRequests(mergeRequests);
  }
  return mergeRequests.filter((mr) => mr.queue === queue);
}

function toPublicMergeRequest(mr: E2eMergeRequestFixture): GitLabMergeRequest {
  return {
    id: mr.id,
    iid: mr.iid,
    title: mr.title,
    projectPath: mr.projectPath,
    authorName: mr.authorName,
    queue: mr.queue,
    state: mr.state,
    isDraft: mr.isDraft,
    isWip: mr.isWip,
    updatedAt: mr.updatedAt,
    webUrl: mr.webUrl,
  };
}

export function fetchE2eGitLabFilterOptions(
  baseUrl: string,
): GitLabFilterOptionsResult {
  const paths = new Set<string>();
  for (const mr of buildE2eMergeRequestFixtures(baseUrl)) {
    if (mr.projectPath) {
      paths.add(mr.projectPath);
    }
  }

  return {
    ok: true,
    projectPaths: [...paths].sort((left, right) => left.localeCompare(right)),
  };
}

/** Fixed clock for Focus fixture staleness — aligned with Jira E2E focus dates. */
export const E2E_FOCUS_GITLAB_NOW = new Date("2026-07-12T12:00:00.000Z");

function buildE2eFocusGitLabMergeRequestFixtures(
  baseUrl: string,
): E2eMergeRequestFixture[] {
  return [
    {
      id: 6001,
      iid: 601,
      title: "Focus reviewer MR pending my review",
      projectPath: "rtg/focus",
      authorName: "Alice Dev",
      queue: "reviewer",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-11T14:00:00.000Z",
      createdAt: "2026-07-10T09:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/focus", 601),
    },
    {
      id: 6002,
      iid: 602,
      title: "Focus stale owned awaiting review",
      projectPath: "rtg/focus",
      authorName: E2E_GITLAB_USER.name,
      queue: "author",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-06T10:00:00.000Z",
      createdAt: "2026-07-01T08:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/focus", 602),
    },
    {
      id: 6003,
      iid: 603,
      title: "Focus recent owned awaiting review",
      projectPath: "rtg/focus",
      authorName: E2E_GITLAB_USER.name,
      queue: "author",
      state: "opened",
      isDraft: false,
      isWip: false,
      updatedAt: "2026-07-11T10:00:00.000Z",
      createdAt: "2026-07-10T08:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/focus", 603),
    },
    {
      id: 6004,
      iid: 604,
      title: "Focus draft reviewer MR",
      projectPath: "rtg/focus",
      authorName: "Bob Reviewer",
      queue: "reviewer",
      state: "opened",
      isDraft: true,
      isWip: true,
      updatedAt: "2026-07-05T12:00:00.000Z",
      createdAt: "2026-07-04T10:00:00.000Z",
      webUrl: buildWebUrl(baseUrl, "rtg/focus", 604),
    },
  ];
}

function toFocusGitLabCandidate(
  mr: E2eMergeRequestFixture,
): FocusGitLabCandidate {
  return {
    id: mr.id,
    iid: mr.iid,
    title: mr.title,
    projectPath: mr.projectPath,
    webUrl: mr.webUrl,
    authorName: mr.authorName,
    isDraft: mr.isDraft,
    isWip: mr.isWip,
    updatedAt: mr.updatedAt,
    state: mr.state,
  };
}

export function fetchE2eFocusGitLabFixture(
  baseUrl: string,
  staleDays: number = getStaleReviewDays(),
  now: Date = E2E_FOCUS_GITLAB_NOW,
): FocusGitLabFetchResult {
  const fixtures = buildE2eFocusGitLabMergeRequestFixtures(baseUrl);
  const reviewerCandidates = fixtures
    .filter((mr) => mr.queue === "reviewer")
    .map(toFocusGitLabCandidate);
  const authorCandidates = fixtures
    .filter((mr) => mr.queue === "author")
    .map(toFocusGitLabCandidate);

  const reviewerMrs = filterFocusReviewerCandidates(reviewerCandidates).map(
    (mr) => mapToFocusGitLabMergeRequest(mr, "reviewer"),
  );
  const staleOwnedMrs = filterFocusStaleOwnedCandidates(
    authorCandidates,
    staleDays,
    now,
  ).map((mr) => mapToFocusGitLabMergeRequest(mr, "stale_owned_awaiting"));

  return {
    ok: true,
    mergeRequests: [...reviewerMrs, ...staleOwnedMrs],
  };
}

export function fetchE2eGitLabFixture(
  baseUrl: string,
  listParams: GitLabListParams,
): GitLabMergeRequestsResult {
  const sanitizedSearch = capGitLabSearchTerm(listParams.search);
  const normalizedSort = normalizeGitLabSort(listParams.sort);
  const safePage =
    Number.isFinite(listParams.page) && listParams.page > 0
      ? Math.floor(listParams.page)
      : 1;
  const safePerPage = GITLAB_PAGE_SIZE;

  const filtered = filterByQueue(
    buildE2eMergeRequestFixtures(baseUrl),
    listParams.queue,
  )
    .filter(
      (mr) =>
        mergeRequestMatchesFilters(mr, listParams.filters) &&
        mergeRequestMatchesSearch(mr, sanitizedSearch),
    )
    .sort((left, right) =>
      compareMergeRequests(
        left,
        right,
        normalizedSort.field,
        normalizedSort.direction,
      ),
    );

  const totalCount = filtered.length;
  const start = (safePage - 1) * safePerPage;
  const pageItems = filtered.slice(start, start + safePerPage);

  return {
    ok: true,
    mergeRequests: pageItems.map(toPublicMergeRequest),
    totalCount,
    page: safePage,
    perPage: safePerPage,
    isLast: start + pageItems.length >= totalCount,
  };
}
