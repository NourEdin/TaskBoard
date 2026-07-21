import {
  JIRA_PAGE_SIZE,
  type JiraListFilters,
  type JiraListParams,
  type JiraSortDirection,
  type JiraSortField,
} from "@/lib/jira-list-params";
import { outboundFetch } from "@/lib/outbound-fetch";

export type JiraIssue = {
  key: string;
  summary: string;
  project: string;
  status: string;
  priority: string;
  url: string;
  updated: string;
};

export type FocusRule = "in_progress" | "stale_waiting";

export type FocusJiraIssue = JiraIssue & { rule: FocusRule };

export type WaitingColumnSelection = {
  projectKey: string;
  statusName: string;
};

export type FocusFetchResult =
  | { ok: true; issues: FocusJiraIssue[] }
  | { ok: false; error: string };

export type JiraFilterOptions = {
  projects: string[];
  priorities: string[];
  statuses: string[];
};

export type JiraFetchResult =
  | {
      ok: true;
      issues: JiraIssue[];
      filterOptions: JiraFilterOptions;
      nextPageToken?: string | null;
      isLast: boolean;
      page: number;
      totalCount: number;
    }
  | { ok: false; status?: number; error: string };

export type JiraUser = {
  accountId: string;
  displayName: string;
};

export type JiraUserResult =
  | { ok: true; user: JiraUser }
  | { ok: false; status?: number; error: string };

type JiraSearchIssue = {
  key: string;
  fields: {
    summary?: string;
    status?: { name?: string };
    priority?: { name?: string };
    project?: { key?: string; name?: string };
    updated?: string;
  };
};

type JiraSearchResponse = {
  issues?: JiraSearchIssue[];
  isLast?: boolean;
  nextPageToken?: string | null;
};

const JQL_UNSAFE_PATTERN = /["\\\n\r]/;

/** Jira text search ignores indexed terms shorter than this length. */
export const JIRA_TEXT_SEARCH_MIN_LENGTH = 3;

/** Lucene operators in summary ~ queries that need client-side substring matching. */
const JIRA_LUCENE_SPECIAL_PATTERN = /[[\]{}()+\\/:^~*?!&|]/;

export function sanitizeJqlLiteral(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || JQL_UNSAFE_PATTERN.test(trimmed)) {
    return null;
  }
  return trimmed.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function sanitizeJqlSearchTerm(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || JQL_UNSAFE_PATTERN.test(trimmed)) {
    return null;
  }
  return trimmed.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function needsClientSideJiraSearch(search: string): boolean {
  const trimmed = search.trim();
  if (!trimmed) {
    return false;
  }
  if (sanitizeJqlSearchTerm(trimmed) === null) {
    return true;
  }
  if (trimmed.length < JIRA_TEXT_SEARCH_MIN_LENGTH) {
    return true;
  }
  return JIRA_LUCENE_SPECIAL_PATTERN.test(trimmed);
}

export function issueMatchesSearch(issue: JiraIssue, search: string): boolean {
  const normalizedSearch = search.trim().toLowerCase();
  if (!normalizedSearch) {
    return true;
  }
  const keyMatch =
    issue.key.toLowerCase() === normalizedSearch ||
    issue.key.toLowerCase().startsWith(normalizedSearch);
  const summaryMatch = issue.summary.toLowerCase().includes(normalizedSearch);
  return keyMatch || summaryMatch;
}

export function buildAssigneeOpenJql(options?: {
  filters?: JiraListFilters;
  search?: string;
  sort?: { field: JiraSortField; direction: JiraSortDirection };
  activeSprintsOnly?: boolean;
}): string {
  const clauses = ["assignee = currentUser()", "statusCategory != Done"];

  if (options?.activeSprintsOnly) {
    clauses.push("sprint in openSprints()");
  }

  if (options?.filters?.project) {
    const project = sanitizeJqlLiteral(options.filters.project);
    if (project) {
      clauses.push(`project = "${project}"`);
    }
  }

  if (options?.filters?.priority) {
    const priority = sanitizeJqlLiteral(options.filters.priority);
    if (priority) {
      clauses.push(`priority = "${priority}"`);
    }
  }

  if (options?.filters?.status) {
    const status = sanitizeJqlLiteral(options.filters.status);
    if (status) {
      clauses.push(`status = "${status}"`);
    }
  }

  if (options?.search) {
    const search = sanitizeJqlSearchTerm(options.search);
    if (search) {
      const keyCandidate = search.toUpperCase();
      clauses.push(
        `(summary ~ "${search}*" OR key = "${keyCandidate}" OR key = "${keyCandidate}*")`,
      );
    }
  }

  let jql = clauses.join(" AND ");

  if (options?.sort) {
    const fieldMap: Record<JiraSortField, string> = {
      project: "project",
      priority: "priority",
      status: "status",
    };
    const direction = options.sort.direction === "desc" ? "DESC" : "ASC";
    jql += ` ORDER BY ${fieldMap[options.sort.field]} ${direction}`;
  }

  return jql;
}

const DEFAULT_STALE_REVIEW_DAYS = 3;

export function getStaleReviewDays(): number {
  const raw = process.env.STALE_REVIEW_DAYS?.trim();
  if (raw) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.floor(parsed);
    }
  }
  return DEFAULT_STALE_REVIEW_DAYS;
}

export function buildInProgressFocusJql(
  waitingColumns: WaitingColumnSelection[] = [],
): string {
  if (waitingColumns.length === 0) {
    return `${buildAssigneeOpenJql()} AND statusCategory = "In Progress" ORDER BY updated DESC`;
  }

  const waitingClause = buildWaitingColumnProjectClauses(waitingColumns);
  // Once review columns are configured, treat only the literal "In Progress"
  // status as active dev work. Other statusCategory=In Progress states such as
  // "Ready for testing" are surfaced only via the stale waiting-column query
  // when that column is selected.
  const base = `${buildAssigneeOpenJql()} AND status = "In Progress"`;
  if (!waitingClause) {
    return `${base} ORDER BY updated DESC`;
  }

  return `${base} AND NOT (${waitingClause}) ORDER BY updated DESC`;
}

export function buildWaitingColumnProjectClauses(
  waitingColumns: WaitingColumnSelection[],
): string | null {
  const byProject = new Map<string, string[]>();

  for (const column of waitingColumns) {
    const projectKey = sanitizeJqlLiteral(column.projectKey);
    const statusName = sanitizeJqlLiteral(column.statusName);
    if (!projectKey || !statusName) {
      continue;
    }

    const statuses = byProject.get(projectKey) ?? [];
    if (!statuses.includes(statusName)) {
      statuses.push(statusName);
      byProject.set(projectKey, statuses);
    }
  }

  if (byProject.size === 0) {
    return null;
  }

  return [...byProject.entries()]
    .map(([projectKey, statuses]) => {
      const statusClause =
        statuses.length === 1
          ? `status = "${statuses[0]}"`
          : `status IN (${statuses.map((status) => `"${status}"`).join(", ")})`;
      return `(project = "${projectKey}" AND ${statusClause})`;
    })
    .join(" OR ");
}

export function issueMatchesWaitingColumn(
  issue: Pick<JiraIssue, "project" | "status">,
  waitingColumns: WaitingColumnSelection[],
): boolean {
  return waitingColumns.some(
    (column) =>
      column.projectKey === issue.project &&
      column.statusName === issue.status,
  );
}

export function isIssueStaleByUpdated(
  updated: string,
  staleDays: number,
  now: Date = new Date(),
): boolean {
  if (!updated) {
    return false;
  }

  const updatedAt = new Date(updated);
  if (Number.isNaN(updatedAt.getTime())) {
    return false;
  }

  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - staleDays);
  return updatedAt <= cutoff;
}

export function filterStaleWaitingIssues(
  issues: JiraIssue[],
  waitingColumns: WaitingColumnSelection[],
  staleDays: number,
  now: Date = new Date(),
): JiraIssue[] {
  return issues.filter(
    (issue) =>
      issueMatchesWaitingColumn(issue, waitingColumns) &&
      isIssueStaleByUpdated(issue.updated, staleDays, now),
  );
}

export function buildStaleWaitingFocusJql(
  waitingColumns: WaitingColumnSelection[],
  staleDays: number,
): string | null {
  if (waitingColumns.length === 0 || staleDays <= 0) {
    return null;
  }

  const projectClauses = buildWaitingColumnProjectClauses(waitingColumns);
  if (!projectClauses) {
    return null;
  }

  return `${buildAssigneeOpenJql()} AND (${projectClauses}) AND updated <= -${staleDays}d ORDER BY updated DESC`;
}

function compareFocusIssues(a: FocusJiraIssue, b: FocusJiraIssue): number {
  const ruleOrder = (rule: FocusRule) => (rule === "in_progress" ? 0 : 1);
  const ruleDiff = ruleOrder(a.rule) - ruleOrder(b.rule);
  if (ruleDiff !== 0) {
    return ruleDiff;
  }

  return new Date(b.updated).getTime() - new Date(a.updated).getTime();
}

export function mergeFocusIssues(
  inProgressIssues: JiraIssue[],
  staleIssues: JiraIssue[],
): FocusJiraIssue[] {
  const byKey = new Map<string, FocusJiraIssue>();

  for (const issue of inProgressIssues) {
    byKey.set(issue.key, { ...issue, rule: "in_progress" });
  }

  for (const issue of staleIssues) {
    if (!byKey.has(issue.key)) {
      byKey.set(issue.key, { ...issue, rule: "stale_waiting" });
    }
  }

  return [...byKey.values()].sort(compareFocusIssues);
}

export function mapJiraSearchResponse(
  data: JiraSearchResponse,
  siteUrl: string,
): JiraIssue[] {
  const baseUrl = siteUrl.replace(/\/$/, "");

  return (data.issues ?? []).map((issue) => ({
    key: issue.key,
    summary: issue.fields.summary ?? "",
    project:
      issue.fields.project?.key ??
      issue.fields.project?.name ??
      issue.key.split("-")[0] ??
      "Unknown",
    status: issue.fields.status?.name ?? "Unknown",
    priority: issue.fields.priority?.name ?? "None",
    url: `${baseUrl}/browse/${issue.key}`,
    updated: issue.fields.updated ?? "",
  }));
}

export function deriveFilterOptions(issues: JiraIssue[]): JiraFilterOptions {
  const projects = new Set<string>();
  const priorities = new Set<string>();
  const statuses = new Set<string>();

  for (const issue of issues) {
    projects.add(issue.project);
    priorities.add(issue.priority);
    statuses.add(issue.status);
  }

  return {
    projects: [...projects].sort((a, b) => a.localeCompare(b)),
    priorities: [...priorities].sort((a, b) => a.localeCompare(b)),
    statuses: [...statuses].sort((a, b) => a.localeCompare(b)),
  };
}

export function getJiraSiteUrl(): string | null {
  const url = process.env.JIRA_SITE_URL?.trim();
  return url || null;
}

/** Playwright E2E sends this header; ignored in production. */
export const E2E_JIRA_MOCK_HEADER = "x-playwright-jira-mock";

/** When sent with the Jira mock header, snooze actions use a past expiry (E2E only). */
export const E2E_SNOOZE_PAST_HEADER = "x-playwright-snooze-past";

/** Playwright E2E: force Jira auth-failure fixture (with mock header). */
export const E2E_JIRA_AUTH_FAIL_HEADER = "x-playwright-jira-auth-fail";

const E2E_JIRA_SEARCH_FIXTURE: JiraSearchResponse = {
  isLast: true,
  issues: [
    {
      key: "RTG-42",
      fields: {
        summary: "Mock assigned issue",
        status: { name: "In Progress" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-50",
      fields: {
        summary: "[BE] Techieplus.plus Deployment Checklist",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-99",
      fields: {
        summary: "Second mock issue",
        status: { name: "To Do" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "OPS-10",
      fields: {
        summary: "Deploy pipeline fix",
        status: { name: "In Progress" },
        priority: { name: "High" },
        project: { key: "OPS", name: "Operations" },
      },
    },
    {
      key: "OPS-11",
      fields: {
        summary: "Rotate secrets",
        status: { name: "To Do" },
        priority: { name: "High" },
        project: { key: "OPS", name: "Operations" },
      },
    },
    {
      key: "WEB-5",
      fields: {
        summary: "Landing page polish",
        status: { name: "In Review" },
        priority: { name: "Low" },
        project: { key: "WEB", name: "Website" },
      },
    },
    {
      key: "WEB-6",
      fields: {
        summary: "Accessibility audit",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "WEB", name: "Website" },
      },
    },
    {
      key: "RTG-100",
      fields: {
        summary: "Pagination fixture alpha",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-101",
      fields: {
        summary: "Pagination fixture beta",
        status: { name: "In Progress" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-102",
      fields: {
        summary: "Pagination fixture gamma",
        status: { name: "In Review" },
        priority: { name: "High" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-103",
      fields: {
        summary: "Pagination fixture delta",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-104",
      fields: {
        summary: "Pagination fixture epsilon",
        status: { name: "In Progress" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-105",
      fields: {
        summary: "Pagination fixture zeta",
        status: { name: "In Review" },
        priority: { name: "High" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-106",
      fields: {
        summary: "Pagination fixture eta",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-107",
      fields: {
        summary: "Pagination fixture theta",
        status: { name: "In Progress" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-108",
      fields: {
        summary: "Pagination fixture iota",
        status: { name: "In Review" },
        priority: { name: "High" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-109",
      fields: {
        summary: "Pagination fixture kappa",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-110",
      fields: {
        summary: "Pagination fixture lambda",
        status: { name: "In Progress" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-111",
      fields: {
        summary: "Pagination fixture mu",
        status: { name: "In Review" },
        priority: { name: "High" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-112",
      fields: {
        summary: "Pagination fixture nu",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-113",
      fields: {
        summary: "Pagination fixture xi",
        status: { name: "In Progress" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-114",
      fields: {
        summary: "Pagination fixture omicron",
        status: { name: "In Review" },
        priority: { name: "High" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-115",
      fields: {
        summary: "Pagination fixture pi",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-116",
      fields: {
        summary: "Pagination fixture rho",
        status: { name: "In Progress" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-117",
      fields: {
        summary: "Pagination fixture sigma",
        status: { name: "In Review" },
        priority: { name: "High" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-118",
      fields: {
        summary: "Pagination fixture tau",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-119",
      fields: {
        summary: "Pagination fixture upsilon",
        status: { name: "In Progress" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-120",
      fields: {
        summary: "Pagination fixture phi",
        status: { name: "In Review" },
        priority: { name: "High" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-121",
      fields: {
        summary: "Pagination fixture chi",
        status: { name: "To Do" },
        priority: { name: "Medium" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-122",
      fields: {
        summary: "Pagination fixture psi",
        status: { name: "In Progress" },
        priority: { name: "Low" },
        project: { key: "RTG", name: "RTG" },
      },
    },
    {
      key: "RTG-123",
      fields: {
        summary: "Pagination fixture omega",
        status: { name: "In Review" },
        priority: { name: "High" },
        project: { key: "RTG", name: "RTG" },
      },
    },
  ],
};

/** E2E fixture keys treated as in an active sprint when the filter is enabled. */
const E2E_ACTIVE_SPRINT_KEYS = new Set([
  "RTG-42",
  "RTG-50",
  "OPS-10",
  "WEB-5",
]);

export function isE2eJiraMockRequest(headerValue: string | null): boolean {
  return (
    process.env.NODE_ENV !== "production" && headerValue?.trim() === "1"
  );
}

export function isE2eJiraAuthFailRequest(headerValue: string | null): boolean {
  return (
    process.env.NODE_ENV !== "production" && headerValue?.trim() === "1"
  );
}

export function fetchE2eJiraAuthFailure(): {
  ok: false;
  status: number;
  error: string;
} {
  return {
    ok: false,
    status: 401,
    error: "Jira rejected the credentials. Check your API token and email.",
  };
}

/**
 * Playwright E2E fetch stub: search returns **200 + empty**, `/myself` returns
 * **401** — same shape as revoked Jira Cloud credentials (JRACLOUD-82932).
 */
export function createE2eJiraAuthFailFetch(): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/myself")) {
      return new Response("Unauthorized", { status: 401 });
    }
    if (url.includes("approximate-count")) {
      return Response.json({ count: 0 });
    }
    return Response.json({ issues: [], isLast: true });
  }) as typeof fetch;
}

export function verifyE2eJiraToken(authFail = false): JiraUserResult {
  if (authFail) {
    return fetchE2eJiraAuthFailure();
  }
  return {
    ok: true,
    user: {
      accountId: "e2e-jira-account",
      displayName: "E2E Jira User",
    },
  };
}

function compareIssues(
  a: JiraIssue,
  b: JiraIssue,
  field: JiraSortField,
  direction: JiraSortDirection,
): number {
  const left = field === "project" ? a.project : field === "priority" ? a.priority : a.status;
  const right = field === "project" ? b.project : field === "priority" ? b.priority : b.status;
  const result = left.localeCompare(right, undefined, { sensitivity: "base" });
  return direction === "desc" ? -result : result;
}

function issueMatchesFilters(
  issue: JiraIssue,
  filters: JiraListFilters,
  search: string,
): boolean {
  if (filters.project && issue.project !== filters.project) {
    return false;
  }
  if (filters.priority && issue.priority !== filters.priority) {
    return false;
  }
  if (filters.status && issue.status !== filters.status) {
    return false;
  }

  if (search && !issueMatchesSearch(issue, search)) {
    return false;
  }

  return true;
}

function paginateIssues(
  issues: JiraIssue[],
  page: number,
): {
  pageIssues: JiraIssue[];
  isLast: boolean;
  nextPageToken: string | null;
  totalCount: number;
} {
  const totalCount = issues.length;
  const start = (page - 1) * JIRA_PAGE_SIZE;
  const pageIssues = issues.slice(start, start + JIRA_PAGE_SIZE);
  const isLast = start + JIRA_PAGE_SIZE >= issues.length;
  const nextPageToken = isLast ? null : `mock-page:${page + 1}`;

  return { pageIssues, isLast, nextPageToken, totalCount };
}

function estimateJiraTotalCount(
  page: number,
  visibleCount: number,
  isLast: boolean,
): number {
  if (isLast) {
    return (page - 1) * JIRA_PAGE_SIZE + visibleCount;
  }
  return page * JIRA_PAGE_SIZE;
}

const E2E_FOCUS_UPDATED_BY_KEY: Record<string, string> = {
  "RTG-42": "2026-06-25T10:00:00.000Z",
  "RTG-101": "2026-06-09T08:00:00.000Z",
  "OPS-10": "2026-06-24T09:00:00.000Z",
  "WEB-5": "2026-06-10T08:00:00.000Z",
  "RTG-102": "2026-06-09T08:00:00.000Z",
};

function enrichE2eFocusIssues(issues: JiraIssue[]): JiraIssue[] {
  return issues.map((issue) => ({
    ...issue,
    updated:
      E2E_FOCUS_UPDATED_BY_KEY[issue.key] ?? "2026-06-20T12:00:00.000Z",
  }));
}

function isE2eInProgressIssue(
  issue: JiraIssue,
  waitingColumns: WaitingColumnSelection[],
): boolean {
  return (
    issue.status === "In Progress" &&
    !issueMatchesWaitingColumn(issue, waitingColumns)
  );
}

function isE2eStaleWaitingIssue(
  issue: JiraIssue,
  waitingColumns: WaitingColumnSelection[],
  staleDays: number,
  now: Date = new Date(),
): boolean {
  const isWaitingColumn = waitingColumns.some(
    (column) =>
      column.projectKey === issue.project &&
      column.statusName === issue.status,
  );
  if (!isWaitingColumn) {
    return false;
  }

  const updatedAt = new Date(issue.updated);
  if (Number.isNaN(updatedAt.getTime())) {
    return false;
  }

  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - staleDays);
  return updatedAt <= cutoff;
}

export function fetchE2eFocusFixture(
  siteUrl: string,
  waitingColumns: WaitingColumnSelection[],
  staleDays: number = getStaleReviewDays(),
  now: Date = new Date(),
): FocusFetchResult {
  const allIssues = enrichE2eFocusIssues(
    mapJiraSearchResponse(E2E_JIRA_SEARCH_FIXTURE, siteUrl),
  );
  const inProgressIssues = allIssues.filter((issue) =>
    isE2eInProgressIssue(issue, waitingColumns),
  );
  const staleIssues = allIssues.filter((issue) =>
    isE2eStaleWaitingIssue(issue, waitingColumns, staleDays, now),
  );

  return {
    ok: true,
    issues: mergeFocusIssues(inProgressIssues, staleIssues),
  };
}

export function fetchE2eJiraFixture(
  siteUrl: string,
  listParams: JiraListParams,
): JiraFetchResult {
  const allIssues = mapJiraSearchResponse(E2E_JIRA_SEARCH_FIXTURE, siteUrl);
  const filterOptions = deriveFilterOptions(allIssues);

  const filtered = allIssues
    .filter((issue) =>
      issueMatchesFilters(issue, listParams.filters, listParams.search),
    )
    .filter(
      (issue) =>
        !listParams.activeSprintsOnly ||
        E2E_ACTIVE_SPRINT_KEYS.has(issue.key),
    )
    .sort((a, b) =>
      compareIssues(a, b, listParams.sort.field, listParams.sort.direction),
    );

  const { pageIssues, isLast, nextPageToken, totalCount } = paginateIssues(
    filtered,
    listParams.page,
  );

  return {
    ok: true,
    issues: pageIssues,
    filterOptions,
    nextPageToken,
    isLast,
    page: listParams.page,
    totalCount,
  };
}

function logJiraDebug(message: string, details: Record<string, unknown>): void {
  if (process.env.NODE_ENV === "production") {
    return;
  }
  console.info("[jira]", message, details);
}

type FetchAssignedOpenIssuesParams = {
  siteUrl: string;
  email: string;
  apiToken: string;
  listParams: JiraListParams;
  fetchFn?: typeof fetch;
};

async function fetchAllAssignedOpenIssues({
  siteUrl,
  email,
  apiToken,
  fetchFn = outboundFetch,
}: Omit<FetchAssignedOpenIssuesParams, "listParams">): Promise<
  JiraFetchResult & { ok: true }
> {
  const allIssuesResult = await fetchAllIssuesForJql({
    siteUrl,
    email,
    apiToken,
    jql: buildAssigneeOpenJql(),
    fetchFn,
  });

  if (!allIssuesResult.ok) {
    throw new Error(`metadata:${allIssuesResult.status ?? 0}`);
  }

  return {
    ok: true,
    issues: allIssuesResult.issues,
    filterOptions: deriveFilterOptions(allIssuesResult.issues),
    isLast: true,
    page: 1,
    totalCount: allIssuesResult.issues.length,
  };
}

type JiraMyselfResponse = {
  accountId?: string;
  displayName?: string;
};

/**
 * Identity check — rejects anonymous access (unlike search/jql).
 * Used for empty-result auth fallback and test connection.
 */
export async function getJiraUser({
  siteUrl,
  email,
  apiToken,
  fetchFn = outboundFetch,
}: {
  siteUrl: string;
  email: string;
  apiToken: string;
  fetchFn?: typeof fetch;
}): Promise<JiraUserResult> {
  const baseUrl = siteUrl.replace(/\/$/, "");
  const auth = Buffer.from(`${email}:${apiToken}`).toString("base64");
  const myselfUrl = `${baseUrl}/rest/api/3/myself`;

  let response: Response;
  try {
    response = await fetchFn(myselfUrl, {
      method: "GET",
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: "application/json",
      },
    });
  } catch (error) {
    logJiraDebug("myself unreachable", {
      url: myselfUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "Could not reach Jira. Check JIRA_SITE_URL." };
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    logJiraDebug("myself failed", {
      url: myselfUrl,
      status: response.status,
      body,
    });

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        status: response.status,
        error: "Jira rejected the credentials. Check your API token and email.",
      };
    }
    return {
      ok: false,
      status: response.status,
      error: `Jira request failed (${response.status}). Try again later.`,
    };
  }

  try {
    const data = (await response.json()) as JiraMyselfResponse;
    if (typeof data.accountId !== "string" || !data.accountId) {
      return { ok: false, error: "Jira returned an invalid response." };
    }
    return {
      ok: true,
      user: {
        accountId: data.accountId,
        displayName:
          typeof data.displayName === "string" && data.displayName
            ? data.displayName
            : data.accountId,
      },
    };
  } catch (error) {
    logJiraDebug("myself invalid json", {
      url: myselfUrl,
      status: response.status,
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "Jira returned an invalid response." };
  }
}

/**
 * Verify token via identity + lightweight assigned-issue read.
 */
export async function verifyJiraToken({
  siteUrl,
  email,
  apiToken,
  fetchFn = outboundFetch,
}: {
  siteUrl: string;
  email: string;
  apiToken: string;
  fetchFn?: typeof fetch;
}): Promise<JiraUserResult> {
  if (!siteUrl.trim()) {
    return {
      ok: false,
      error: "Jira is not configured. Check JIRA_SITE_URL.",
    };
  }

  const userResult = await getJiraUser({
    siteUrl,
    email,
    apiToken,
    fetchFn,
  });
  if (!userResult.ok) {
    return userResult;
  }

  const searchResult = await fetchJiraSearchPage({
    siteUrl,
    email,
    apiToken,
    jql: buildAssigneeOpenJql(),
    maxResults: 1,
    fetchFn,
  });

  if (!searchResult.ok) {
    if (searchResult.status === 401 || searchResult.status === 403) {
      return {
        ok: false,
        status: searchResult.status,
        error:
          "Jira token can read your profile but cannot search issues. Check project permissions.",
      };
    }
    return searchResult;
  }

  return userResult;
}

/**
 * When search returned zero issues, confirm auth via `/myself` before treating
 * the empty list as genuine (bad credentials often yield 200 + empty).
 */
async function resolveEmptyJiraSearchResult({
  siteUrl,
  email,
  apiToken,
  fetchFn,
  searchIssueCount,
  emptyResult,
}: {
  siteUrl: string;
  email: string;
  apiToken: string;
  fetchFn: typeof fetch;
  searchIssueCount: number;
  emptyResult: Extract<JiraFetchResult, { ok: true }>;
}): Promise<JiraFetchResult> {
  if (searchIssueCount > 0) {
    return emptyResult;
  }

  const userResult = await getJiraUser({
    siteUrl,
    email,
    apiToken,
    fetchFn,
  });
  if (!userResult.ok) {
    return {
      ok: false,
      status: userResult.status,
      error: userResult.error,
    };
  }

  return emptyResult;
}

async function fetchJiraSearchPage({
  siteUrl,
  email,
  apiToken,
  jql,
  nextPageToken,
  maxResults = JIRA_PAGE_SIZE,
  fetchFn = outboundFetch,
}: {
  siteUrl: string;
  email: string;
  apiToken: string;
  jql: string;
  nextPageToken?: string;
  maxResults?: number;
  fetchFn?: typeof fetch;
}): Promise<
  | { ok: true; data: JiraSearchResponse }
  | { ok: false; status?: number; error: string }
> {
  const baseUrl = siteUrl.replace(/\/$/, "");
  const auth = Buffer.from(`${email}:${apiToken}`).toString("base64");
  const searchUrl = `${baseUrl}/rest/api/3/search/jql`;

  let response: Response;
  try {
    response = await fetchFn(searchUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jql,
        fields: ["summary", "status", "priority", "project", "updated"],
        maxResults,
        ...(nextPageToken ? { nextPageToken } : {}),
      }),
    });
  } catch (error) {
    logJiraDebug("search unreachable", {
      url: searchUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "Could not reach Jira. Check JIRA_SITE_URL." };
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    logJiraDebug("search failed", {
      url: searchUrl,
      status: response.status,
      body,
    });

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        status: response.status,
        error: "Jira rejected the credentials. Check your API token and email.",
      };
    }
    return {
      ok: false,
      status: response.status,
      error: `Jira request failed (${response.status}). Try again later.`,
    };
  }

  try {
    const data = (await response.json()) as JiraSearchResponse;
    return { ok: true, data };
  } catch (error) {
    logJiraDebug("search invalid json", {
      url: searchUrl,
      status: response.status,
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "Jira returned an invalid response." };
  }
}

async function fetchAllIssuesForJql({
  siteUrl,
  email,
  apiToken,
  jql,
  fetchFn = outboundFetch,
  maxIssues = 500,
}: {
  siteUrl: string;
  email: string;
  apiToken: string;
  jql: string;
  fetchFn?: typeof fetch;
  maxIssues?: number;
}): Promise<
  | { ok: true; issues: JiraIssue[] }
  | { ok: false; status?: number; error: string }
> {
  const baseUrl = siteUrl.replace(/\/$/, "");
  const allIssues: JiraIssue[] = [];
  let nextPageToken: string | undefined;

  do {
    const pageResult = await fetchJiraSearchPage({
      siteUrl,
      email,
      apiToken,
      jql,
      nextPageToken,
      fetchFn,
    });

    if (!pageResult.ok) {
      return pageResult;
    }

    allIssues.push(...mapJiraSearchResponse(pageResult.data, baseUrl));
    nextPageToken = pageResult.data.nextPageToken ?? undefined;
    if (pageResult.data.isLast || !nextPageToken) {
      break;
    }
  } while (allIssues.length < maxIssues);

  return { ok: true, issues: allIssues };
}

async function fetchAssignedOpenIssuesWithClientSideSearch({
  siteUrl,
  email,
  apiToken,
  listParams,
  fetchFn = outboundFetch,
}: FetchAssignedOpenIssuesParams): Promise<JiraFetchResult> {
  const jql = buildAssigneeOpenJql({
    filters: listParams.filters,
    sort: listParams.sort,
    activeSprintsOnly: listParams.activeSprintsOnly,
  });

  logJiraDebug("client-side search request", {
    jql,
    search: listParams.search,
    page: listParams.page,
  });

  const fetched = await fetchAllIssuesForJql({
    siteUrl,
    email,
    apiToken,
    jql,
    fetchFn,
  });

  if (!fetched.ok) {
    return { ok: false, status: fetched.status, error: fetched.error };
  }

  const filtered = fetched.issues
    .filter((issue) => issueMatchesSearch(issue, listParams.search))
    .sort((a, b) =>
      compareIssues(a, b, listParams.sort.field, listParams.sort.direction),
    );

  const { pageIssues, isLast, nextPageToken, totalCount } = paginateIssues(
    filtered,
    listParams.page,
  );

  let filterOptions: JiraFilterOptions = {
    projects: [],
    priorities: [],
    statuses: [],
  };

  try {
    const metadata = await fetchAllAssignedOpenIssues({
      siteUrl,
      email,
      apiToken,
      fetchFn,
    });
    filterOptions = metadata.filterOptions;
  } catch {
    filterOptions = deriveFilterOptions(fetched.issues);
  }

  logJiraDebug("client-side search success", {
    issueCount: pageIssues.length,
    keys: pageIssues.map((issue) => issue.key),
  });

  const successResult = {
    ok: true as const,
    issues: pageIssues,
    filterOptions,
    nextPageToken,
    isLast,
    page: listParams.page,
    totalCount,
  };

  if (pageIssues.length > 0) {
    return successResult;
  }

  // Auth is proven when the API returned any issues (even if this page is empty
  // after client-side filter/pagination). Only probe `/myself` when search was empty.
  return resolveEmptyJiraSearchResult({
    siteUrl,
    email,
    apiToken,
    fetchFn,
    searchIssueCount: fetched.issues.length,
    emptyResult: successResult,
  });
}

async function fetchJiraApproximateCount({
  siteUrl,
  email,
  apiToken,
  jql,
  fetchFn = outboundFetch,
}: {
  siteUrl: string;
  email: string;
  apiToken: string;
  jql: string;
  fetchFn?: typeof fetch;
}): Promise<number | null> {
  const baseUrl = siteUrl.replace(/\/$/, "");
  const auth = Buffer.from(`${email}:${apiToken}`).toString("base64");
  const countUrl = `${baseUrl}/rest/api/3/search/approximate-count`;

  try {
    const response = await fetchFn(countUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jql }),
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as { count?: number };
    if (typeof data.count !== "number" || !Number.isFinite(data.count)) {
      return null;
    }

    return Math.max(0, Math.floor(data.count));
  } catch {
    return null;
  }
}

export async function fetchAssignedOpenIssues({
  siteUrl,
  email,
  apiToken,
  listParams,
  fetchFn = outboundFetch,
}: FetchAssignedOpenIssuesParams): Promise<JiraFetchResult> {
  if (listParams.search && needsClientSideJiraSearch(listParams.search)) {
    return fetchAssignedOpenIssuesWithClientSideSearch({
      siteUrl,
      email,
      apiToken,
      listParams,
      fetchFn,
    });
  }

  const baseUrl = siteUrl.replace(/\/$/, "");
  const jql = buildAssigneeOpenJql({
    filters: listParams.filters,
    search: listParams.search,
    sort: listParams.sort,
    activeSprintsOnly: listParams.activeSprintsOnly,
  });

  logJiraDebug("search request", {
    jql,
    page: listParams.page,
  });

  let nextPageToken: string | undefined;
  let data: JiraSearchResponse | undefined;

  for (let currentPage = 1; currentPage <= listParams.page; currentPage += 1) {
    const pageResult = await fetchJiraSearchPage({
      siteUrl,
      email,
      apiToken,
      jql,
      nextPageToken,
      fetchFn,
    });

    if (!pageResult.ok) {
      return {
        ok: false,
        status: pageResult.status,
        error: pageResult.error,
      };
    }

    data = pageResult.data;
    if (currentPage === listParams.page) {
      break;
    }

    if (pageResult.data.isLast || !pageResult.data.nextPageToken) {
      const visibleCount = 0;
      const isLast = true;
      const totalCount =
        (await fetchJiraApproximateCount({
          siteUrl,
          email,
          apiToken,
          jql,
          fetchFn,
        })) ?? estimateJiraTotalCount(listParams.page, visibleCount, isLast);

      const emptyBeyondLast = {
        ok: true as const,
        issues: [] as JiraIssue[],
        filterOptions: { projects: [], priorities: [], statuses: [] },
        isLast,
        page: listParams.page,
        totalCount,
      };

      // Intermediate pages already authenticated if they returned issues; the
      // last fetched page's issue count is the search evidence we have here.
      return resolveEmptyJiraSearchResult({
        siteUrl,
        email,
        apiToken,
        fetchFn,
        searchIssueCount: pageResult.data.issues?.length ?? 0,
        emptyResult: emptyBeyondLast,
      });
    }

    nextPageToken = pageResult.data.nextPageToken ?? undefined;
  }

  if (!data) {
    return { ok: false, error: "Jira returned an invalid response." };
  }

  let filterOptions: JiraFilterOptions = {
    projects: [],
    priorities: [],
    statuses: [],
  };

  try {
    const metadata = await fetchAllAssignedOpenIssues({
      siteUrl,
      email,
      apiToken,
      fetchFn,
    });
    filterOptions = metadata.filterOptions;
  } catch {
    filterOptions = deriveFilterOptions(mapJiraSearchResponse(data, baseUrl));
  }

  logJiraDebug("search success", {
    issueCount: data.issues?.length ?? 0,
    keys: (data.issues ?? []).map((issue) => issue.key),
  });

  const issues = mapJiraSearchResponse(data, baseUrl);
  const isLast = data.isLast ?? !data.nextPageToken;
  const totalCount =
    (await fetchJiraApproximateCount({
      siteUrl,
      email,
      apiToken,
      jql,
      fetchFn,
    })) ?? estimateJiraTotalCount(listParams.page, issues.length, isLast);

  const successResult = {
    ok: true as const,
    issues,
    filterOptions,
    nextPageToken: data.nextPageToken,
    isLast,
    page: listParams.page,
    totalCount,
  };

  if (issues.length > 0) {
    return successResult;
  }

  return resolveEmptyJiraSearchResult({
    siteUrl,
    email,
    apiToken,
    fetchFn,
    searchIssueCount: 0,
    emptyResult: successResult,
  });
}

type FetchFocusJiraIssuesParams = {
  siteUrl: string;
  email: string;
  apiToken: string;
  waitingColumns: WaitingColumnSelection[];
  staleDays?: number;
  fetchFn?: typeof fetch;
};

export async function fetchFocusJiraIssues({
  siteUrl,
  email,
  apiToken,
  waitingColumns,
  staleDays = getStaleReviewDays(),
  fetchFn = outboundFetch,
}: FetchFocusJiraIssuesParams): Promise<FocusFetchResult> {
  const inProgressResult = await fetchAllIssuesForJql({
    siteUrl,
    email,
    apiToken,
    jql: buildInProgressFocusJql(waitingColumns),
    fetchFn,
  });

  if (!inProgressResult.ok) {
    return { ok: false, error: inProgressResult.error };
  }

  const staleJql = buildStaleWaitingFocusJql(waitingColumns, staleDays);
  let staleIssues: JiraIssue[] = [];

  if (staleJql) {
    const staleResult = await fetchAllIssuesForJql({
      siteUrl,
      email,
      apiToken,
      jql: staleJql,
      fetchFn,
    });

    if (!staleResult.ok) {
      return { ok: false, error: staleResult.error };
    }

    staleIssues = filterStaleWaitingIssues(
      staleResult.issues,
      waitingColumns,
      staleDays,
    );
  }

  return {
    ok: true,
    issues: mergeFocusIssues(inProgressResult.issues, staleIssues),
  };
}

export type AssignedOpenProject = {
  projectKey: string;
  projectName: string;
};

export type AssignedOpenProjectsResult =
  | { ok: true; projects: AssignedOpenProject[] }
  | { ok: false; error: string };

export async function fetchAssignedOpenProjects({
  siteUrl,
  email,
  apiToken,
  fetchFn = outboundFetch,
}: {
  siteUrl: string;
  email: string;
  apiToken: string;
  fetchFn?: typeof fetch;
}): Promise<AssignedOpenProjectsResult> {
  const result = await fetchAllIssuesForJql({
    siteUrl,
    email,
    apiToken,
    jql: buildAssigneeOpenJql(),
    fetchFn,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  const byKey = new Map<string, string>();
  for (const issue of result.issues) {
    if (!byKey.has(issue.project)) {
      byKey.set(issue.project, issue.project);
    }
  }

  return {
    ok: true,
    projects: [...byKey.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([projectKey, projectName]) => ({ projectKey, projectName })),
  };
}
