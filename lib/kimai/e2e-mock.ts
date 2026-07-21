import {
  KIMAI_PAGE_SIZE,
  type KimaiListParams,
} from "@/lib/kimai-list-params";
import {
  mapKimaiTimesheetRow,
  resolveKimaiDateRange,
  type KimaiListTimesheetsParams,
  type KimaiTimesheetRow,
} from "@/lib/kimai-list-query";
import type {
  KimaiActiveTimesheetResult,
  KimaiActivitiesResult,
  KimaiListTimesheetsResult,
  KimaiProjectsResult,
  KimaiTimesheetResult,
} from "@/lib/kimai/client";
import type { KimaiActivity, KimaiProject, KimaiTimesheet } from "@/lib/kimai/types";

/** Playwright E2E sends this header; ignored in production. */
export const E2E_KIMAI_MOCK_HEADER = "x-playwright-kimai-mock";

/** Playwright E2E: force Kimai auth-failure fixture (with mock header). */
export const E2E_KIMAI_AUTH_FAIL_HEADER = "x-playwright-kimai-auth-fail";

export type KimaiE2eTimesheetsResult =
  | {
      ok: true;
      rows: KimaiTimesheetRow[];
      page: number;
      isLast: boolean;
      totalCount: number;
    }
  | { ok: false; error: string };

export type KimaiE2eFilterOptionsResult =
  | {
      ok: true;
      projects: KimaiProject[];
      activities: KimaiActivity[];
    }
  | { ok: false; error: string };

const E2E_KIMAI_PROJECTS: KimaiProject[] = [
  { id: 1, name: "Internal" },
  { id: 2, name: "Client A" },
];

const E2E_KIMAI_ACTIVITIES: KimaiActivity[] = [
  { id: 10, name: "Development", projectId: 1 },
  { id: 11, name: "Meetings", projectId: 1 },
  { id: 20, name: "Support", projectId: 2 },
];

function projectRef(projectId: number): KimaiProject {
  const project = E2E_KIMAI_PROJECTS.find((entry) => entry.id === projectId);
  return project ?? { id: projectId, name: String(projectId) };
}

function activityRef(activityId: number): KimaiActivity {
  const activity = E2E_KIMAI_ACTIVITIES.find((entry) => entry.id === activityId);
  return (
    activity ?? {
      id: activityId,
      name: String(activityId),
      projectId: 0,
    }
  );
}

function buildE2eTimesheetFixtures(): KimaiTimesheet[] {
  const fixtures: KimaiTimesheet[] = [
    {
      id: 1,
      begin: "2026-06-25T10:00:00+0200",
      end: null,
      duration: 1800,
      description: "RTG-42: Active mock timer",
      project: projectRef(1),
      activity: activityRef(10),
    },
    {
      id: 2,
      begin: "2026-06-24T14:00:00+0200",
      end: "2026-06-24T15:30:00+0200",
      duration: 5400,
      description: "RTG-50: Deployment checklist",
      project: projectRef(1),
      activity: activityRef(10),
    },
    {
      id: 3,
      begin: "2026-06-20T09:00:00+0200",
      end: "2026-06-20T10:00:00+0200",
      duration: 3600,
      description: "Client support call",
      project: projectRef(2),
      activity: activityRef(20),
    },
    {
      id: 4,
      begin: "2026-05-01T08:00:00+0200",
      end: "2026-05-01T09:00:00+0200",
      duration: 3600,
      description: "Older entry outside 30d window",
      project: projectRef(1),
      activity: activityRef(11),
    },
  ];

  for (let index = 0; index < 30; index += 1) {
    const day = String((index % 28) + 1).padStart(2, "0");
    const projectId = index % 3 === 0 ? 2 : 1;
    const activityId = projectId === 2 ? 20 : index % 2 === 0 ? 10 : 11;
    fixtures.push({
      id: 100 + index,
      begin: `2026-06-${day}T${String(8 + (index % 10)).padStart(2, "0")}:00:00+0200`,
      end: `2026-06-${day}T${String(9 + (index % 10)).padStart(2, "0")}:00:00+0200`,
      duration: 3600,
      description: `Pagination fixture ${String.fromCharCode(97 + (index % 26))}`,
      project: projectRef(projectId),
      activity: activityRef(activityId),
    });
  }

  return fixtures;
}

const E2E_KIMAI_TIMESHEET_FIXTURES = buildE2eTimesheetFixtures();

/** Shared across Turbopack bundles so E2E reset clears the same store mutations use. */
const E2E_KIMAI_MUTABLE_STATE_KEY = "__rtgE2eKimaiMutableState__";

type E2eKimaiMutableState = {
  timesheets: KimaiTimesheet[] | null;
  nextTimesheetId: number;
};

function getE2eKimaiMutableState(): E2eKimaiMutableState {
  const globalState = globalThis as typeof globalThis & {
    [E2E_KIMAI_MUTABLE_STATE_KEY]?: E2eKimaiMutableState;
  };

  if (!globalState[E2E_KIMAI_MUTABLE_STATE_KEY]) {
    globalState[E2E_KIMAI_MUTABLE_STATE_KEY] = {
      timesheets: null,
      nextTimesheetId: 10_000,
    };
  }

  return globalState[E2E_KIMAI_MUTABLE_STATE_KEY];
}

function cloneE2eTimesheetFixtures(): KimaiTimesheet[] {
  return structuredClone(E2E_KIMAI_TIMESHEET_FIXTURES);
}

function getMutableE2eKimaiTimesheets(): KimaiTimesheet[] {
  const mutableState = getE2eKimaiMutableState();

  if (!mutableState.timesheets) {
    mutableState.timesheets = cloneE2eTimesheetFixtures();
    const maxId = mutableState.timesheets.reduce(
      (max, timesheet) => Math.max(max, timesheet.id),
      0,
    );
    mutableState.nextTimesheetId = maxId + 1;
  }

  return mutableState.timesheets;
}

/** Reset in-memory timer fixtures between E2E runs. */
export function resetE2eKimaiTimerState(): void {
  getE2eKimaiMutableState().timesheets = null;
}

function formatE2eKimaiDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}+0200`;
}

function findE2eKimaiTimesheet(timesheetId: number): KimaiTimesheet | undefined {
  return getMutableE2eKimaiTimesheets().find(
    (timesheet) => timesheet.id === timesheetId,
  );
}

function stopAllE2eKimaiActiveTimesheets(now: Date): void {
  for (const timesheet of getMutableE2eKimaiTimesheets()) {
    if (timesheet.end === null) {
      timesheet.end = formatE2eKimaiDateTime(now);
      const beginMs = Date.parse(timesheet.begin);
      const endMs = now.getTime();
      timesheet.duration = Number.isFinite(beginMs)
        ? Math.max(0, Math.floor((endMs - beginMs) / 1000))
        : timesheet.duration;
    }
  }
}

export function getE2eKimaiActiveTimesheet(): KimaiActiveTimesheetResult {
  const active =
    getMutableE2eKimaiTimesheets().find((timesheet) => timesheet.end === null) ??
    null;
  return { ok: true, timesheet: active };
}

export function e2eKimaiStartTimesheet({
  projectId,
  activityId,
  description,
  now = new Date("2026-06-25T15:30:45"),
}: {
  projectId: number;
  activityId: number;
  description: string;
  now?: Date;
}): KimaiTimesheetResult {
  stopAllE2eKimaiActiveTimesheets(now);

  const mutableState = getE2eKimaiMutableState();
  const timesheet: KimaiTimesheet = {
    id: mutableState.nextTimesheetId,
    begin: formatE2eKimaiDateTime(now),
    end: null,
    duration: 0,
    description,
    project: projectRef(projectId),
    activity: activityRef(activityId),
  };
  mutableState.nextTimesheetId += 1;
  getMutableE2eKimaiTimesheets().unshift(timesheet);

  return { ok: true, timesheet };
}

export function e2eKimaiStopTimesheet(
  timesheetId: number,
  now: Date = new Date("2026-06-25T15:30:45"),
): KimaiTimesheetResult {
  const timesheet = findE2eKimaiTimesheet(timesheetId);
  if (!timesheet) {
    return { ok: false, error: `Kimai request failed (404). Try again later.` };
  }

  if (timesheet.end === null) {
    timesheet.end = formatE2eKimaiDateTime(now);
    const beginMs = Date.parse(timesheet.begin);
    timesheet.duration = Number.isFinite(beginMs)
      ? Math.max(0, Math.floor((now.getTime() - beginMs) / 1000))
      : timesheet.duration;
  }

  return { ok: true, timesheet };
}

export function e2eKimaiRestartTimesheet(
  timesheetId: number,
  now: Date = new Date("2026-06-25T15:30:45"),
): KimaiTimesheetResult {
  const source = findE2eKimaiTimesheet(timesheetId);
  if (!source) {
    return { ok: false, error: `Kimai request failed (404). Try again later.` };
  }

  const projectId = resolveProjectId(source.project);
  const activityId = resolveActivityId(source.activity);
  const description = source.description ?? "";

  return e2eKimaiStartTimesheet({
    projectId,
    activityId,
    description,
    now,
  });
}

export function isE2eKimaiMockRequest(headerValue: string | null): boolean {
  return (
    process.env.NODE_ENV !== "production" && headerValue?.trim() === "1"
  );
}

export function isE2eKimaiAuthFailRequest(headerValue: string | null): boolean {
  return (
    process.env.NODE_ENV !== "production" && headerValue?.trim() === "1"
  );
}

export function fetchE2eKimaiAuthFailure(): {
  ok: false;
  status: number;
  error: string;
} {
  return {
    ok: false,
    status: 401,
    error: "Kimai rejected the API token. Check your token in Integrations.",
  };
}

export const E2E_KIMAI_USER = {
  id: 9001,
  username: "e2e-kimai",
  alias: "E2E Kimai User",
} as const;

export function verifyE2eKimaiToken(authFail = false):
  | { ok: true; user: { id: number; username: string; displayName: string } }
  | { ok: false; status?: number; error: string } {
  if (authFail) {
    return fetchE2eKimaiAuthFailure();
  }
  return {
    ok: true,
    user: {
      id: E2E_KIMAI_USER.id,
      username: E2E_KIMAI_USER.username,
      displayName: E2E_KIMAI_USER.alias,
    },
  };
}

function resolveProjectId(
  project: KimaiTimesheet["project"],
): number {
  return typeof project === "number" ? project : project.id;
}

function resolveActivityId(
  activity: KimaiTimesheet["activity"],
): number {
  return typeof activity === "number" ? activity : activity.id;
}

function timesheetMatchesSearch(timesheet: KimaiTimesheet, search: string): boolean {
  if (!search) {
    return true;
  }
  const haystack = timesheet.description?.toLowerCase() ?? "";
  return haystack.includes(search.toLowerCase());
}

function timesheetMatchesFilters(
  timesheet: KimaiTimesheet,
  listParams: KimaiListParams,
  now: Date,
): boolean {
  const { filters, search, range } = listParams;

  if (filters.project) {
    const projectId = Number.parseInt(filters.project, 10);
    if (resolveProjectId(timesheet.project) !== projectId) {
      return false;
    }
  }

  if (filters.activity) {
    const activityId = Number.parseInt(filters.activity, 10);
    if (resolveActivityId(timesheet.activity) !== activityId) {
      return false;
    }
  }

  if (filters.state === "running" && timesheet.end !== null) {
    return false;
  }
  if (filters.state === "stopped" && timesheet.end === null) {
    return false;
  }

  if (!timesheetMatchesSearch(timesheet, search)) {
    return false;
  }

  const { begin, end } = resolveKimaiDateRange(range, now);
  const beginMs = Date.parse(timesheet.begin);
  if (begin && Number.isFinite(beginMs) && beginMs < Date.parse(begin)) {
    return false;
  }
  if (end && Number.isFinite(beginMs) && beginMs > Date.parse(end)) {
    return false;
  }

  return true;
}

function compareTimesheets(
  a: KimaiTimesheet,
  b: KimaiTimesheet,
  field: KimaiListParams["sort"]["field"],
  direction: KimaiListParams["sort"]["direction"],
): number {
  const left = field === "end" ? a.end ?? "" : a.begin;
  const right = field === "end" ? b.end ?? "" : b.begin;
  const result = left.localeCompare(right);
  return direction === "desc" ? -result : result;
}

function paginateTimesheets(
  timesheets: KimaiTimesheet[],
  page: number,
): {
  pageTimesheets: KimaiTimesheet[];
  isLast: boolean;
  totalCount: number;
} {
  const totalCount = timesheets.length;
  const start = (page - 1) * KIMAI_PAGE_SIZE;
  const pageTimesheets = timesheets.slice(start, start + KIMAI_PAGE_SIZE);
  const isLast = start + KIMAI_PAGE_SIZE >= timesheets.length;

  return { pageTimesheets, isLast, totalCount };
}

export function listE2eKimaiProjects(): KimaiProjectsResult {
  return {
    ok: true,
    projects: [...E2E_KIMAI_PROJECTS],
  };
}

export function listE2eKimaiActivities(projectId: number): KimaiActivitiesResult {
  return {
    ok: true,
    activities: E2E_KIMAI_ACTIVITIES.filter(
      (activity) => activity.projectId === projectId,
    ),
  };
}

function timesheetMatchesApiParams(
  timesheet: KimaiTimesheet,
  params: KimaiListTimesheetsParams,
): boolean {
  if (params.term) {
    const haystack = timesheet.description?.toLowerCase() ?? "";
    if (!haystack.includes(params.term.toLowerCase())) {
      return false;
    }
  }

  if (params.projects?.length) {
    const projectId = resolveProjectId(timesheet.project);
    if (!params.projects.includes(projectId)) {
      return false;
    }
  }

  if (params.activities?.length) {
    const activityId = resolveActivityId(timesheet.activity);
    if (!params.activities.includes(activityId)) {
      return false;
    }
  }

  if (params.active === 1 && timesheet.end !== null) {
    return false;
  }
  if (params.active === 0 && timesheet.end === null) {
    return false;
  }

  const beginMs = Date.parse(timesheet.begin);
  if (params.begin && Number.isFinite(beginMs) && beginMs < Date.parse(params.begin)) {
    return false;
  }
  if (params.end && Number.isFinite(beginMs) && beginMs > Date.parse(params.end)) {
    return false;
  }

  return true;
}

function compareTimesheetsApi(
  a: KimaiTimesheet,
  b: KimaiTimesheet,
  orderBy: KimaiListTimesheetsParams["orderBy"] = "begin",
  order: KimaiListTimesheetsParams["order"] = "DESC",
): number {
  const field = orderBy ?? "begin";
  const left = field === "end" ? a.end ?? "" : a.begin;
  const right = field === "end" ? b.end ?? "" : b.begin;
  const result = left.localeCompare(right);
  return order === "DESC" ? -result : result;
}

export function listE2eKimaiTimesheets(
  params: KimaiListTimesheetsParams = {},
): KimaiListTimesheetsResult {
  const filtered = getMutableE2eKimaiTimesheets()
    .filter((timesheet) => timesheetMatchesApiParams(timesheet, params))
    .sort((a, b) => compareTimesheetsApi(a, b, params.orderBy, params.order));

  const page = params.page ?? 1;
  const pageSize = params.size ?? KIMAI_PAGE_SIZE;
  const start = (page - 1) * pageSize;
  const pageTimesheets = filtered.slice(start, start + pageSize);

  return {
    ok: true,
    timesheets: pageTimesheets,
    totalCount: filtered.length,
  };
}

export function fetchE2eKimaiTimesheets(
  listParams: KimaiListParams,
  now: Date = new Date("2026-06-25T15:30:45"),
): KimaiE2eTimesheetsResult {
  const filtered = getMutableE2eKimaiTimesheets()
    .filter((timesheet) => timesheetMatchesFilters(timesheet, listParams, now))
    .sort((a, b) =>
      compareTimesheets(a, b, listParams.sort.field, listParams.sort.direction),
    );

  const { pageTimesheets, isLast, totalCount } = paginateTimesheets(
    filtered,
    listParams.page,
  );

  return {
    ok: true,
    rows: pageTimesheets.map((timesheet) => mapKimaiTimesheetRow(timesheet, now)),
    page: listParams.page,
    isLast,
    totalCount,
  };
}

export function fetchE2eKimaiFilterOptions(): KimaiE2eFilterOptionsResult {
  return {
    ok: true,
    projects: [...E2E_KIMAI_PROJECTS],
    activities: [...E2E_KIMAI_ACTIVITIES],
  };
}
