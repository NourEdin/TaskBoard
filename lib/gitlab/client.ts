import { outboundFetch } from "@/lib/outbound-fetch";
import { getGitLabBaseUrl } from "@/lib/gitlab/config";
import {
  capGitLabSearchTerm,
  GITLAB_PAGE_SIZE,
  normalizeGitLabSort,
  sanitizeGitLabProjectPath,
  type GitLabListFilters,
  type GitLabQueue,
  type GitLabSortDirection,
  type GitLabSortField,
} from "@/lib/gitlab-list-params";
import { buildGitLabMergeRequestsQuery } from "@/lib/gitlab-list-query";

export {
  GITLAB_PAGE_SIZE,
  type GitLabListFilters,
  type GitLabQueue,
  type GitLabSortDirection,
  type GitLabSortField,
};
export { buildGitLabMergeRequestsQuery };

export type GitLabMergeRequest = {
  id: number;
  iid: number;
  title: string;
  projectPath: string;
  authorName: string;
  queue: "reviewer" | "author";
  state: string;
  isDraft: boolean;
  isWip: boolean;
  updatedAt: string;
  webUrl: string;
};

export type GitLabUser = {
  id: number;
  username: string;
  name: string;
};

export type GitLabClientError = {
  ok: false;
  status?: number;
  error: string;
};

export type GitLabUserResult =
  | { ok: true; user: GitLabUser }
  | GitLabClientError;

export type GitLabMergeRequestsResult =
  | {
      ok: true;
      mergeRequests: GitLabMergeRequest[];
      totalCount: number;
      page: number;
      perPage: number;
      isLast: boolean;
    }
  | GitLabClientError;

export type GitLabFilterOptionsResult =
  | { ok: true; projectPaths: string[] }
  | GitLabClientError;

type GitLabApiUser = {
  id?: number;
  username?: string;
  name?: string;
};

type GitLabApiApprovedBy =
  | { id?: number; user?: { id?: number } }
  | { user?: { id?: number }; id?: number };

type GitLabApiMergeRequest = {
  id?: number;
  iid?: number;
  title?: string;
  state?: string;
  draft?: boolean;
  work_in_progress?: boolean;
  updated_at?: string;
  created_at?: string;
  web_url?: string;
  references?: { full?: string; short?: string; relative?: string };
  author?: { id?: number; name?: string; username?: string };
  approved_by?: GitLabApiApprovedBy[];
};

type MappedMergeRequest = GitLabMergeRequest & {
  createdAt: string;
  approvedByUserIds: number[] | null;
};

type GitLabRequestSuccess<T> = {
  ok: true;
  data: T;
  response: Response;
};

const GITLAB_COLLECTION_PAGE_SIZE = 100;
const GITLAB_MAX_COLLECTION_PAGES = 20;

function parseApprovedByUserIds(
  approvedBy: GitLabApiApprovedBy[] | undefined,
): number[] | null {
  if (!Array.isArray(approvedBy)) {
    return null;
  }
  const ids: number[] = [];
  for (const entry of approvedBy) {
    const id = entry.user?.id ?? entry.id;
    if (typeof id === "number" && Number.isFinite(id)) {
      ids.push(id);
    }
  }
  return ids;
}

/** Derive `group/project` from GitLab list fields (references.full or web_url). */
export function deriveGitLabProjectPath(
  raw: GitLabApiMergeRequest,
  baseUrl?: string | null,
): string {
  const fullRef = raw.references?.full?.trim();
  if (fullRef) {
    const bang = fullRef.lastIndexOf("!");
    if (bang > 0) {
      return fullRef.slice(0, bang);
    }
  }

  const webUrl = raw.web_url?.trim();
  if (webUrl) {
    try {
      const url = new URL(webUrl);
      const marker = "/-/merge_requests/";
      const idx = url.pathname.indexOf(marker);
      if (idx > 1) {
        return url.pathname.slice(1, idx);
      }
    } catch {
      // fall through
    }
  }

  if (baseUrl && raw.iid != null) {
    // Last resort: empty path — caller may still build a partial URL.
    return "";
  }

  return "";
}

export function buildGitLabMergeRequestWebUrl({
  webUrl,
  baseUrl,
  projectPath,
  iid,
}: {
  webUrl?: string;
  baseUrl: string;
  projectPath: string;
  iid: number;
}): string {
  if (webUrl?.trim()) {
    return webUrl.trim();
  }
  const normalized = baseUrl.replace(/\/+$/, "");
  if (!projectPath) {
    return normalized;
  }
  return `${normalized}/${projectPath}/-/merge_requests/${iid}`;
}

export function mapGitLabMergeRequest(
  raw: GitLabApiMergeRequest,
  queue: "reviewer" | "author",
  baseUrl: string,
): MappedMergeRequest | null {
  if (
    typeof raw.id !== "number" ||
    typeof raw.iid !== "number" ||
    typeof raw.title !== "string"
  ) {
    return null;
  }

  const isDraft = Boolean(raw.draft);
  const isWip = Boolean(raw.work_in_progress) || isDraft;
  const projectPath = deriveGitLabProjectPath(raw, baseUrl);
  const authorName =
    raw.author?.name?.trim() ||
    raw.author?.username?.trim() ||
    "Unknown author";

  return {
    id: raw.id,
    iid: raw.iid,
    title: raw.title,
    projectPath,
    authorName,
    queue,
    state: raw.state ?? "opened",
    isDraft,
    isWip,
    updatedAt: raw.updated_at ?? "",
    createdAt: raw.created_at ?? raw.updated_at ?? "",
    webUrl: buildGitLabMergeRequestWebUrl({
      webUrl: raw.web_url,
      baseUrl,
      projectPath,
      iid: raw.iid,
    }),
    approvedByUserIds: parseApprovedByUserIds(raw.approved_by),
  };
}

function userHasApproved(
  mr: MappedMergeRequest,
  userId: number,
): boolean | null {
  if (mr.approvedByUserIds === null) {
    return null;
  }
  return mr.approvedByUserIds.includes(userId);
}

/**
 * Exclude MRs the current user already approved when `approved_by` is present.
 * When approval data is missing (common on list responses / older GitLab),
 * include all reviewer matches so actionable MRs are not hidden.
 */
export function filterReviewerApprovals(
  mergeRequests: MappedMergeRequest[],
  userId: number,
): MappedMergeRequest[] {
  return mergeRequests.filter((mr) => {
    const approved = userHasApproved(mr, userId);
    if (approved === null) {
      return true;
    }
    return !approved;
  });
}

export function mergeRequestMatchesSearch(
  mr: GitLabMergeRequest,
  search: string,
): boolean {
  const normalized = capGitLabSearchTerm(search).toLowerCase();
  if (!normalized) {
    return true;
  }

  if (mr.title.toLowerCase().includes(normalized)) {
    return true;
  }

  const projectPath = mr.projectPath.toLowerCase();
  const projectIid = projectPath ? `${projectPath}!${mr.iid}` : `!${mr.iid}`;

  if (projectIid === normalized || projectIid.startsWith(normalized)) {
    return true;
  }

  const bang = normalized.lastIndexOf("!");
  if (bang >= 0) {
    const fragmentIndex = projectIid.indexOf(normalized);
    if (
      fragmentIndex !== -1 &&
      fragmentIndex + normalized.length === projectIid.length
    ) {
      return true;
    }

    if (normalized.startsWith("!")) {
      const iid = Number.parseInt(normalized.slice(1), 10);
      if (Number.isFinite(iid) && iid === mr.iid) {
        return true;
      }
    }
  }

  if (/^\d+$/.test(normalized)) {
    const iid = Number.parseInt(normalized, 10);
    if (Number.isFinite(iid) && iid === mr.iid) {
      return true;
    }
  }

  if (bang < 0 && !/^\d+$/.test(normalized) && projectPath) {
    if (projectPath.includes(normalized)) {
      return true;
    }
  }

  return false;
}

function mergeRequestMatchesFilters(
  mr: MappedMergeRequest,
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

  return true;
}

function compareMergeRequests(
  a: MappedMergeRequest,
  b: MappedMergeRequest,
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

function toPublicMergeRequest(mr: MappedMergeRequest): GitLabMergeRequest {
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

function dedupeMergeRequests(
  mergeRequests: MappedMergeRequest[],
): MappedMergeRequest[] {
  const byId = new Map<number, MappedMergeRequest>();
  for (const mr of mergeRequests) {
    const existing = byId.get(mr.id);
    if (!existing) {
      byId.set(mr.id, mr);
      continue;
    }
    // Prefer reviewer queue when the same MR appears in both sets.
    if (existing.queue === "author" && mr.queue === "reviewer") {
      byId.set(mr.id, mr);
    }
  }
  return [...byId.values()];
}

async function gitlabRequest<T>({
  apiToken,
  path,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  path: string;
  fetchFn?: typeof fetch;
}): Promise<GitLabRequestSuccess<T> | GitLabClientError> {
  const baseUrl = getGitLabBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      error: "GitLab is not configured. Check GITLAB_BASE_URL.",
    };
  }

  const url = `${baseUrl.replace(/\/$/, "")}${path}`;

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: "GET",
      headers: {
        "PRIVATE-TOKEN": apiToken,
        Accept: "application/json",
      },
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      ok: false,
      error: timedOut
        ? "GitLab did not respond in time. Check GITLAB_BASE_URL and network access."
        : "Could not reach GitLab. Check GITLAB_BASE_URL.",
    };
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        status: response.status,
        error:
          "GitLab rejected the API token. Check your token in Integrations.",
      };
    }
    return {
      ok: false,
      status: response.status,
      error: `GitLab request failed (${response.status}). Try again later.`,
    };
  }

  try {
    const data = (await response.json()) as T;
    return { ok: true, data, response };
  } catch {
    return { ok: false, error: "GitLab returned an invalid response." };
  }
}

export async function fetchGitLabQueueMergeRequests({
  apiToken,
  userId,
  queue,
  fetchFn,
}: {
  apiToken: string;
  userId: number;
  queue: "reviewer" | "author";
  fetchFn?: typeof fetch;
}): Promise<{ ok: true; items: MappedMergeRequest[] } | GitLabClientError> {
  const baseUrl = getGitLabBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      error: "GitLab is not configured. Check GITLAB_BASE_URL.",
    };
  }

  const items: MappedMergeRequest[] = [];
  let page = 1;

  while (page <= GITLAB_MAX_COLLECTION_PAGES) {
    const query = buildGitLabMergeRequestsQuery({
      queue,
      userId,
      page,
      perPage: GITLAB_COLLECTION_PAGE_SIZE,
    });
    const result = await gitlabRequest<GitLabApiMergeRequest[]>({
      apiToken,
      path: `/api/v4/merge_requests${query}`,
      fetchFn,
    });

    if (!result.ok) {
      return result;
    }

    if (!Array.isArray(result.data)) {
      return { ok: false, error: "GitLab returned an invalid response." };
    }

    for (const raw of result.data) {
      const mapped = mapGitLabMergeRequest(raw, queue, baseUrl);
      if (mapped) {
        items.push(mapped);
      }
    }

    if (result.data.length < GITLAB_COLLECTION_PAGE_SIZE) {
      break;
    }
    page += 1;
  }

  if (queue === "reviewer") {
    return { ok: true, items: filterReviewerApprovals(items, userId) };
  }

  return { ok: true, items };
}

function applyListPipeline(
  items: MappedMergeRequest[],
  {
    filters,
    search,
    sort,
    page,
    perPage,
  }: {
    filters?: GitLabListFilters;
    search?: string;
    sort?: { field: GitLabSortField; direction: GitLabSortDirection };
    page: number;
    perPage: number;
  },
): {
  mergeRequests: GitLabMergeRequest[];
  totalCount: number;
  page: number;
  perPage: number;
  isLast: boolean;
} {
  const sanitizedSearch = capGitLabSearchTerm(search ?? "");
  const normalizedSort = normalizeGitLabSort(sort);
  const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
  const safePerPage =
    Number.isFinite(perPage) && perPage > 0
      ? Math.min(Math.floor(perPage), 100)
      : GITLAB_PAGE_SIZE;

  const filtered = items.filter(
    (mr) =>
      mergeRequestMatchesFilters(mr, filters) &&
      mergeRequestMatchesSearch(mr, sanitizedSearch),
  );

  filtered.sort((a, b) =>
    compareMergeRequests(
      a,
      b,
      normalizedSort.field,
      normalizedSort.direction,
    ),
  );

  const totalCount = filtered.length;
  const start = (safePage - 1) * safePerPage;
  const pageItems = filtered.slice(start, start + safePerPage);

  return {
    mergeRequests: pageItems.map(toPublicMergeRequest),
    totalCount,
    page: safePage,
    perPage: safePerPage,
    isLast: start + pageItems.length >= totalCount,
  };
}

/**
 * Verify a PAT can read identity and list merge requests (`read_api`).
 * Calls `GET /api/v4/user`, then a lightweight MR list (`per_page=1`).
 */
export async function verifyGitLabToken({
  apiToken,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  fetchFn?: typeof fetch;
}): Promise<GitLabUserResult> {
  const userResult = await getGitLabUser({ apiToken, fetchFn });
  if (!userResult.ok) {
    return userResult;
  }

  const mrResult = await gitlabRequest<GitLabApiMergeRequest[]>({
    apiToken,
    path: "/api/v4/merge_requests?per_page=1&state=opened&draft=false",
    fetchFn,
  });

  if (!mrResult.ok) {
    if (mrResult.status === 401 || mrResult.status === 403) {
      return {
        ok: false,
        status: mrResult.status,
        error:
          "GitLab token can read your profile but cannot list merge requests. Ensure the read_api scope is granted.",
      };
    }
    return mrResult;
  }

  if (!Array.isArray(mrResult.data)) {
    return { ok: false, error: "GitLab returned an invalid response." };
  }

  return userResult;
}

export async function getGitLabUser({
  apiToken,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  fetchFn?: typeof fetch;
}): Promise<GitLabUserResult> {
  const result = await gitlabRequest<GitLabApiUser>({
    apiToken,
    path: "/api/v4/user",
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  if (
    typeof result.data.id !== "number" ||
    typeof result.data.username !== "string"
  ) {
    return { ok: false, error: "GitLab returned an invalid response." };
  }

  return {
    ok: true,
    user: {
      id: result.data.id,
      username: result.data.username,
      name: result.data.name?.trim() || result.data.username,
    },
  };
}

export async function listGitLabMergeRequests({
  apiToken,
  userId,
  queue = "all",
  filters,
  search,
  sort,
  page = 1,
  perPage = GITLAB_PAGE_SIZE,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  userId: number;
  queue?: GitLabQueue;
  filters?: GitLabListFilters;
  search?: string;
  sort?: { field: GitLabSortField; direction: GitLabSortDirection };
  page?: number;
  perPage?: number;
  fetchFn?: typeof fetch;
}): Promise<GitLabMergeRequestsResult> {
  const queues: Array<"reviewer" | "author"> =
    queue === "all" ? ["reviewer", "author"] : [queue];

  const collected: MappedMergeRequest[] = [];

  for (const q of queues) {
    const result = await fetchGitLabQueueMergeRequests({
      apiToken,
      userId,
      queue: q,
      fetchFn,
    });
    if (!result.ok) {
      return result;
    }
    collected.push(...result.items);
  }

  const merged = queue === "all" ? dedupeMergeRequests(collected) : collected;

  return {
    ok: true,
    ...applyListPipeline(merged, { filters, search, sort, page, perPage }),
  };
}

export async function fetchGitLabFilterOptions({
  apiToken,
  userId,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  userId: number;
  fetchFn?: typeof fetch;
}): Promise<GitLabFilterOptionsResult> {
  const reviewer = await fetchGitLabQueueMergeRequests({
    apiToken,
    userId,
    queue: "reviewer",
    fetchFn,
  });
  if (!reviewer.ok) {
    return reviewer;
  }
  const author = await fetchGitLabQueueMergeRequests({
    apiToken,
    userId,
    queue: "author",
    fetchFn,
  });
  if (!author.ok) {
    return author;
  }

  const paths = new Set<string>();
  for (const mr of [...reviewer.items, ...author.items]) {
    if (mr.projectPath) {
      paths.add(mr.projectPath);
    }
  }

  return {
    ok: true,
    projectPaths: [...paths].sort((a, b) => a.localeCompare(b)),
  };
}
