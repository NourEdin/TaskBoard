export const GITLAB_PAGE_SIZE = 25;
export const MAX_GITLAB_SEARCH_LENGTH = 200;

export const GITLAB_PARAM_SEARCH = "gitlabSearch";
export const GITLAB_PARAM_PROJECT = "gitlabProject";
export const GITLAB_PARAM_QUEUE = "gitlabQueue";
export const GITLAB_PARAM_STATE = "gitlabState";
export const GITLAB_PARAM_SORT = "gitlabSort";
export const GITLAB_PARAM_ORDER = "gitlabOrder";

export const GITLAB_QUERY_PARAM_KEYS = [
  GITLAB_PARAM_SEARCH,
  GITLAB_PARAM_PROJECT,
  GITLAB_PARAM_QUEUE,
  GITLAB_PARAM_STATE,
  GITLAB_PARAM_SORT,
  GITLAB_PARAM_ORDER,
] as const;

export type GitLabQueue = "all" | "reviewer" | "author";
export type GitLabSortField = "updated" | "created" | "project" | "title";
export type GitLabSortDirection = "asc" | "desc";
export type GitLabStateFilter = "opened" | "wip";

export type GitLabListFilters = {
  projectPath?: string;
  /** `opened` = non-WIP opened MRs; `wip` = draft/WIP only. */
  state?: GitLabStateFilter;
};

export type GitLabListParams = {
  search: string;
  queue: GitLabQueue;
  filters: GitLabListFilters;
  sort: { field: GitLabSortField; direction: GitLabSortDirection };
  page: number;
};

const SORT_FIELDS = new Set<GitLabSortField>([
  "updated",
  "created",
  "project",
  "title",
]);
const SORT_DIRECTIONS = new Set<GitLabSortDirection>(["asc", "desc"]);
const QUEUES = new Set<GitLabQueue>(["all", "reviewer", "author"]);
const STATE_FILTERS = new Set<GitLabStateFilter>(["opened", "wip"]);

function firstValue(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function sanitizePage(page: unknown): number {
  if (typeof page !== "number" || !Number.isInteger(page) || page <= 0) {
    return 1;
  }
  return page;
}

export function capGitLabSearchTerm(value: string): string {
  return value
    .trim()
    .slice(0, MAX_GITLAB_SEARCH_LENGTH)
    .replace(/[\u0000-\u001f]/g, "");
}

export function sanitizeGitLabProjectPath(
  value: string | undefined,
): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim().slice(0, 512);
  if (!trimmed || /[\u0000-\u001f]/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

function sanitizeSortField(field: unknown): GitLabSortField {
  return typeof field === "string" && SORT_FIELDS.has(field as GitLabSortField)
    ? (field as GitLabSortField)
    : "updated";
}

function sanitizeSortDirection(direction: unknown): GitLabSortDirection {
  return typeof direction === "string" &&
    SORT_DIRECTIONS.has(direction as GitLabSortDirection)
    ? (direction as GitLabSortDirection)
    : "desc";
}

function sanitizeQueue(queue: unknown): GitLabQueue {
  return typeof queue === "string" && QUEUES.has(queue as GitLabQueue)
    ? (queue as GitLabQueue)
    : "all";
}

function sanitizeStateFilter(state: unknown): GitLabStateFilter | undefined {
  return typeof state === "string" &&
    STATE_FILTERS.has(state as GitLabStateFilter)
    ? (state as GitLabStateFilter)
    : undefined;
}

export function normalizeGitLabSort(sort?: {
  field: GitLabSortField;
  direction: GitLabSortDirection;
}): { field: GitLabSortField; direction: GitLabSortDirection } {
  return {
    field: sanitizeSortField(sort?.field),
    direction: sanitizeSortDirection(sort?.direction),
  };
}

/** Re-validate list params from client/server-action input (defense in depth). */
export function sanitizeGitLabListParams(
  params: GitLabListParams,
  overrides: { page?: number } = {},
): GitLabListParams {
  return {
    search: capGitLabSearchTerm(params.search ?? ""),
    queue: sanitizeQueue(params.queue),
    filters: {
      projectPath: sanitizeGitLabProjectPath(params.filters?.projectPath),
      state: sanitizeStateFilter(params.filters?.state),
    },
    sort: normalizeGitLabSort(params.sort),
    page: sanitizePage(overrides.page ?? params.page),
  };
}

export function parseGitLabListParams(
  searchParams: Record<string, string | string[] | undefined>,
): GitLabListParams {
  const sortField = firstValue(searchParams[GITLAB_PARAM_SORT]);
  const sortOrder = firstValue(searchParams[GITLAB_PARAM_ORDER]);

  const field: GitLabSortField =
    sortField && SORT_FIELDS.has(sortField as GitLabSortField)
      ? (sortField as GitLabSortField)
      : "updated";
  const direction: GitLabSortDirection =
    sortOrder && SORT_DIRECTIONS.has(sortOrder as GitLabSortDirection)
      ? (sortOrder as GitLabSortDirection)
      : "desc";

  const queueRaw = firstValue(searchParams[GITLAB_PARAM_QUEUE]);
  const queue: GitLabQueue =
    queueRaw && QUEUES.has(queueRaw as GitLabQueue)
      ? (queueRaw as GitLabQueue)
      : "all";

  const projectPath = sanitizeGitLabProjectPath(
    firstValue(searchParams[GITLAB_PARAM_PROJECT]),
  );
  const search = capGitLabSearchTerm(
    firstValue(searchParams[GITLAB_PARAM_SEARCH]) ?? "",
  );

  const stateRaw = firstValue(searchParams[GITLAB_PARAM_STATE]);
  const state =
    stateRaw && STATE_FILTERS.has(stateRaw as GitLabStateFilter)
      ? (stateRaw as GitLabStateFilter)
      : undefined;

  return {
    search,
    queue,
    filters: {
      projectPath,
      state,
    },
    sort: { field, direction },
    page: 1,
  };
}

export function hasActiveGitLabListFilters(params: GitLabListParams): boolean {
  return Boolean(
    params.search ||
      params.filters.projectPath ||
      params.filters.state ||
      params.queue !== "all",
  );
}

export function buildGitLabListQuery(
  params: GitLabListParams,
  overrides: Partial<{
    search: string;
    project: string;
    queue: GitLabQueue | "";
    state: GitLabStateFilter | "";
    sortField: GitLabSortField;
    sortOrder: GitLabSortDirection;
  }> = {},
): string {
  const query = new URLSearchParams();

  const search = overrides.search ?? params.search;
  const project = overrides.project ?? params.filters.projectPath ?? "";
  const queue = overrides.queue ?? params.queue;
  const state = overrides.state ?? params.filters.state ?? "";
  const sortField = overrides.sortField ?? params.sort.field;
  const sortOrder = overrides.sortOrder ?? params.sort.direction;

  if (search) {
    query.set(GITLAB_PARAM_SEARCH, search);
  }
  if (project) {
    query.set(GITLAB_PARAM_PROJECT, project);
  }
  if (queue && queue !== "all") {
    query.set(GITLAB_PARAM_QUEUE, queue);
  }
  if (state) {
    query.set(GITLAB_PARAM_STATE, state);
  }
  if (sortField !== "updated") {
    query.set(GITLAB_PARAM_SORT, sortField);
  }
  if (sortOrder !== "desc") {
    query.set(GITLAB_PARAM_ORDER, sortOrder);
  }

  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export function applyGitLabListQueryToSearchParams(
  current: URLSearchParams,
  params: GitLabListParams,
  overrides: Partial<{
    search: string;
    project: string;
    queue: GitLabQueue | "";
    state: GitLabStateFilter | "";
    sortField: GitLabSortField;
    sortOrder: GitLabSortDirection;
  }> = {},
): string {
  const next = new URLSearchParams(current.toString());

  for (const key of GITLAB_QUERY_PARAM_KEYS) {
    next.delete(key);
  }

  const gitlabQuery = buildGitLabListQuery(params, overrides);
  const gitlabParams = new URLSearchParams(gitlabQuery.replace(/^\?/, ""));
  gitlabParams.forEach((value, key) => {
    next.set(key, value);
  });

  const serialized = next.toString();
  return serialized ? `?${serialized}` : "";
}
