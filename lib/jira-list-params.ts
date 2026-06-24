export const JIRA_PAGE_SIZE = 25;

export const JIRA_PARAM_SEARCH = "jiraSearch";
export const JIRA_PARAM_PROJECT = "jiraProject";
export const JIRA_PARAM_PRIORITY = "jiraPriority";
export const JIRA_PARAM_STATUS = "jiraStatus";
export const JIRA_PARAM_SORT = "jiraSort";
export const JIRA_PARAM_ORDER = "jiraOrder";
export const JIRA_PARAM_ACTIVE_SPRINTS = "jiraActiveSprints";

export type JiraSortField = "project" | "priority" | "status";
export type JiraSortDirection = "asc" | "desc";

export type JiraListFilters = {
  project?: string;
  priority?: string;
  status?: string;
};

export type JiraListParams = {
  search: string;
  filters: JiraListFilters;
  sort: { field: JiraSortField; direction: JiraSortDirection };
  page: number;
  activeSprintsOnly: boolean;
};

const SORT_FIELDS = new Set<JiraSortField>(["project", "priority", "status"]);
const SORT_DIRECTIONS = new Set<JiraSortDirection>(["asc", "desc"]);

function firstValue(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

export function parseJiraListParams(
  searchParams: Record<string, string | string[] | undefined>,
): JiraListParams {
  const sortField = firstValue(searchParams[JIRA_PARAM_SORT]);
  const sortOrder = firstValue(searchParams[JIRA_PARAM_ORDER]);

  const field: JiraSortField =
    sortField && SORT_FIELDS.has(sortField as JiraSortField)
      ? (sortField as JiraSortField)
      : "project";
  const direction: JiraSortDirection =
    sortOrder && SORT_DIRECTIONS.has(sortOrder as JiraSortDirection)
      ? (sortOrder as JiraSortDirection)
      : "asc";

  const project = firstValue(searchParams[JIRA_PARAM_PROJECT])?.trim();
  const priority = firstValue(searchParams[JIRA_PARAM_PRIORITY])?.trim();
  const status = firstValue(searchParams[JIRA_PARAM_STATUS])?.trim();
  const search = firstValue(searchParams[JIRA_PARAM_SEARCH])?.trim() ?? "";
  const activeSprintsOnly =
    firstValue(searchParams[JIRA_PARAM_ACTIVE_SPRINTS]) === "1";

  return {
    search,
    filters: {
      project: project || undefined,
      priority: priority || undefined,
      status: status || undefined,
    },
    sort: { field, direction },
    page: 1,
    activeSprintsOnly,
  };
}

export function hasActiveJiraListFilters(params: JiraListParams): boolean {
  return Boolean(
    params.search ||
      params.filters.project ||
      params.filters.priority ||
      params.filters.status ||
      params.activeSprintsOnly,
  );
}

export function buildJiraListQuery(
  params: JiraListParams,
  overrides: Partial<{
    search: string;
    project: string;
    priority: string;
    status: string;
    sortField: JiraSortField;
    sortOrder: JiraSortDirection;
    activeSprintsOnly: boolean;
  }> = {},
): string {
  const query = new URLSearchParams();

  const search = overrides.search ?? params.search;
  const project = overrides.project ?? params.filters.project ?? "";
  const priority = overrides.priority ?? params.filters.priority ?? "";
  const status = overrides.status ?? params.filters.status ?? "";
  const sortField = overrides.sortField ?? params.sort.field;
  const sortOrder = overrides.sortOrder ?? params.sort.direction;
  const activeSprintsOnly =
    overrides.activeSprintsOnly ?? params.activeSprintsOnly;

  if (search) {
    query.set(JIRA_PARAM_SEARCH, search);
  }
  if (project) {
    query.set(JIRA_PARAM_PROJECT, project);
  }
  if (priority) {
    query.set(JIRA_PARAM_PRIORITY, priority);
  }
  if (status) {
    query.set(JIRA_PARAM_STATUS, status);
  }
  if (sortField !== "project") {
    query.set(JIRA_PARAM_SORT, sortField);
  }
  if (sortOrder !== "asc") {
    query.set(JIRA_PARAM_ORDER, sortOrder);
  }
  if (activeSprintsOnly) {
    query.set(JIRA_PARAM_ACTIVE_SPRINTS, "1");
  }

  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}
