export const KIMAI_PAGE_SIZE = 25;
export const MAX_KIMAI_SEARCH_LENGTH = 200;

export const KIMAI_PARAM_SEARCH = "kimaiSearch";
export const KIMAI_PARAM_PROJECT = "kimaiProject";
export const KIMAI_PARAM_ACTIVITY = "kimaiActivity";
export const KIMAI_PARAM_STATE = "kimaiState";
export const KIMAI_PARAM_RANGE = "kimaiRange";
export const KIMAI_PARAM_SORT = "kimaiSort";
export const KIMAI_PARAM_ORDER = "kimaiOrder";

export const KIMAI_QUERY_PARAM_KEYS = [
  KIMAI_PARAM_SEARCH,
  KIMAI_PARAM_PROJECT,
  KIMAI_PARAM_ACTIVITY,
  KIMAI_PARAM_STATE,
  KIMAI_PARAM_RANGE,
  KIMAI_PARAM_SORT,
  KIMAI_PARAM_ORDER,
] as const;

export type KimaiSortField = "begin" | "end";
export type KimaiSortDirection = "asc" | "desc";
export type KimaiStateFilter = "running" | "stopped";
export type KimaiRangePreset = "all" | "7d" | "30d";

export type KimaiListFilters = {
  project?: string;
  activity?: string;
  state?: KimaiStateFilter;
};

export type KimaiListParams = {
  search: string;
  filters: KimaiListFilters;
  sort: { field: KimaiSortField; direction: KimaiSortDirection };
  range: KimaiRangePreset;
  page: number;
};

const SORT_FIELDS = new Set<KimaiSortField>(["begin", "end"]);
const SORT_DIRECTIONS = new Set<KimaiSortDirection>(["asc", "desc"]);
const STATE_FILTERS = new Set<KimaiStateFilter>(["running", "stopped"]);
const RANGE_PRESETS = new Set<Exclude<KimaiRangePreset, "all">>(["7d", "30d"]);

function firstValue(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function parsePositiveInt(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return undefined;
  }
  const parsed = Number.parseInt(trimmed, 10);
  return parsed > 0 ? trimmed : undefined;
}

export function capKimaiSearchTerm(value: string): string {
  return value.trim().slice(0, MAX_KIMAI_SEARCH_LENGTH);
}

function sanitizeSortField(field: unknown): KimaiSortField {
  return typeof field === "string" && SORT_FIELDS.has(field as KimaiSortField)
    ? (field as KimaiSortField)
    : "begin";
}

function sanitizeSortDirection(direction: unknown): KimaiSortDirection {
  return typeof direction === "string" &&
    SORT_DIRECTIONS.has(direction as KimaiSortDirection)
    ? (direction as KimaiSortDirection)
    : "desc";
}

function sanitizeStateFilter(state: unknown): KimaiStateFilter | undefined {
  return typeof state === "string" && STATE_FILTERS.has(state as KimaiStateFilter)
    ? (state as KimaiStateFilter)
    : undefined;
}

function sanitizeRangePreset(range: unknown): KimaiRangePreset {
  if (range === "all") {
    return "all";
  }
  return typeof range === "string" &&
    RANGE_PRESETS.has(range as Exclude<KimaiRangePreset, "all">)
    ? (range as Exclude<KimaiRangePreset, "all">)
    : "all";
}

function sanitizePage(page: unknown): number {
  if (typeof page !== "number" || !Number.isInteger(page) || page <= 0) {
    return 1;
  }
  return page;
}

/** Re-validate list params from client/server-action input (defense in depth). */
export function sanitizeKimaiListParams(
  params: KimaiListParams,
  overrides: { page?: number } = {},
): KimaiListParams {
  return {
    search: capKimaiSearchTerm(params.search ?? ""),
    filters: {
      project: parsePositiveInt(params.filters?.project),
      activity: parsePositiveInt(params.filters?.activity),
      state: sanitizeStateFilter(params.filters?.state),
    },
    sort: {
      field: sanitizeSortField(params.sort?.field),
      direction: sanitizeSortDirection(params.sort?.direction),
    },
    range: sanitizeRangePreset(params.range),
    page: sanitizePage(overrides.page ?? params.page),
  };
}

export function parseKimaiListParams(
  searchParams: Record<string, string | string[] | undefined>,
): KimaiListParams {
  const sortField = firstValue(searchParams[KIMAI_PARAM_SORT]);
  const sortOrder = firstValue(searchParams[KIMAI_PARAM_ORDER]);

  const field: KimaiSortField =
    sortField && SORT_FIELDS.has(sortField as KimaiSortField)
      ? (sortField as KimaiSortField)
      : "begin";
  const direction: KimaiSortDirection =
    sortOrder && SORT_DIRECTIONS.has(sortOrder as KimaiSortDirection)
      ? (sortOrder as KimaiSortDirection)
      : "desc";

  const project = parsePositiveInt(
    firstValue(searchParams[KIMAI_PARAM_PROJECT]),
  );
  const activity = parsePositiveInt(
    firstValue(searchParams[KIMAI_PARAM_ACTIVITY]),
  );
  const search = capKimaiSearchTerm(
    firstValue(searchParams[KIMAI_PARAM_SEARCH]) ?? "",
  );

  const stateRaw = firstValue(searchParams[KIMAI_PARAM_STATE]);
  const state =
    stateRaw && STATE_FILTERS.has(stateRaw as KimaiStateFilter)
      ? (stateRaw as KimaiStateFilter)
      : undefined;

  const rangeRaw = firstValue(searchParams[KIMAI_PARAM_RANGE]);
  const range: KimaiRangePreset =
    rangeRaw && RANGE_PRESETS.has(rangeRaw as Exclude<KimaiRangePreset, "all">)
      ? (rangeRaw as Exclude<KimaiRangePreset, "all">)
      : "all";

  return {
    search,
    filters: {
      project,
      activity,
      state,
    },
    sort: { field, direction },
    range,
    page: 1,
  };
}

export function hasActiveKimaiListFilters(params: KimaiListParams): boolean {
  return Boolean(
    params.search ||
      params.filters.project ||
      params.filters.activity ||
      params.filters.state ||
      params.range !== "all",
  );
}

export function buildKimaiListQuery(
  params: KimaiListParams,
  overrides: Partial<{
    search: string;
    project: string;
    activity: string;
    state: KimaiStateFilter | "";
    range: KimaiRangePreset;
    sortField: KimaiSortField;
    sortOrder: KimaiSortDirection;
  }> = {},
): string {
  const query = new URLSearchParams();

  const search = overrides.search ?? params.search;
  const project = overrides.project ?? params.filters.project ?? "";
  const activity = overrides.activity ?? params.filters.activity ?? "";
  const state = overrides.state ?? params.filters.state ?? "";
  const range = overrides.range ?? params.range;
  const sortField = overrides.sortField ?? params.sort.field;
  const sortOrder = overrides.sortOrder ?? params.sort.direction;

  if (search) {
    query.set(KIMAI_PARAM_SEARCH, search);
  }
  if (project) {
    query.set(KIMAI_PARAM_PROJECT, project);
  }
  if (activity) {
    query.set(KIMAI_PARAM_ACTIVITY, activity);
  }
  if (state) {
    query.set(KIMAI_PARAM_STATE, state);
  }
  if (range !== "all") {
    query.set(KIMAI_PARAM_RANGE, range);
  }
  if (sortField !== "begin") {
    query.set(KIMAI_PARAM_SORT, sortField);
  }
  if (sortOrder !== "desc") {
    query.set(KIMAI_PARAM_ORDER, sortOrder);
  }

  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export function applyKimaiListQueryToSearchParams(
  current: URLSearchParams,
  params: KimaiListParams,
  overrides: Partial<{
    search: string;
    project: string;
    activity: string;
    state: KimaiStateFilter | "";
    range: KimaiRangePreset;
    sortField: KimaiSortField;
    sortOrder: KimaiSortDirection;
  }> = {},
): string {
  const next = new URLSearchParams(current.toString());

  for (const key of KIMAI_QUERY_PARAM_KEYS) {
    next.delete(key);
  }

  const kimaiQuery = buildKimaiListQuery(params, overrides);
  const kimaiParams = new URLSearchParams(kimaiQuery.replace(/^\?/, ""));
  kimaiParams.forEach((value, key) => {
    next.set(key, value);
  });

  const serialized = next.toString();
  return serialized ? `?${serialized}` : "";
}
