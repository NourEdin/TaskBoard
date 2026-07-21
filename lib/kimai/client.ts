import { outboundFetch } from "@/lib/outbound-fetch";
import { buildKimaiTimesheetsQuery } from "@/lib/kimai-list-query";
import type { KimaiListTimesheetsParams } from "@/lib/kimai-list-query";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import {
  e2eKimaiRestartTimesheet,
  e2eKimaiStartTimesheet,
  e2eKimaiStopTimesheet,
  fetchE2eKimaiFilterOptions,
  getE2eKimaiActiveTimesheet,
  isE2eKimaiMockRequest,
  listE2eKimaiActivities,
  listE2eKimaiProjects,
  listE2eKimaiTimesheets,
} from "@/lib/kimai/e2e-mock";
import type {
  KimaiActivity,
  KimaiProject,
  KimaiTimesheet,
} from "@/lib/kimai/types";

export { E2E_KIMAI_MOCK_HEADER } from "@/lib/kimai/e2e-mock";

export type { KimaiListTimesheetsParams } from "@/lib/kimai-list-query";

export type KimaiClientError = {
  ok: false;
  status?: number;
  error: string;
};

export type KimaiUser = {
  id: number;
  username: string;
  displayName: string;
};

export type KimaiUserResult =
  | { ok: true; user: KimaiUser }
  | KimaiClientError;

export type KimaiListTimesheetsResult =
  | {
      ok: true;
      timesheets: KimaiTimesheet[];
      totalCount?: number;
    }
  | KimaiClientError;

export type KimaiActiveTimesheetResult =
  | { ok: true; timesheet: KimaiTimesheet | null }
  | KimaiClientError;

export type KimaiTimesheetResult =
  | { ok: true; timesheet: KimaiTimesheet }
  | KimaiClientError;

export type KimaiProjectsResult =
  | { ok: true; projects: KimaiProject[] }
  | KimaiClientError;

export type KimaiActivitiesResult =
  | { ok: true; activities: KimaiActivity[] }
  | KimaiClientError;

type KimaiApiProjectRef =
  | number
  | { id: number; name?: string; [key: string]: unknown };

type KimaiApiActivityRef =
  | number
  | {
      id: number;
      name?: string;
      project?: { id: number } | null;
      [key: string]: unknown;
    };

type KimaiApiTimesheet = {
  id: number;
  begin: string;
  end: string | null;
  duration: number;
  description: string | null;
  project: KimaiApiProjectRef;
  activity: KimaiApiActivityRef;
};

type KimaiApiProject = {
  id: number;
  name: string;
};

type KimaiApiActivity = {
  id: number;
  name: string;
  project?: { id: number } | null;
};

type KimaiRequestSuccess<T> = {
  ok: true;
  data: T;
  response: Response;
};

function mapKimaiProjectRef(ref: KimaiApiProjectRef): KimaiProject | number {
  if (typeof ref === "number") {
    return ref;
  }
  return { id: ref.id, name: ref.name ?? String(ref.id) };
}

function mapKimaiActivityRef(
  ref: KimaiApiActivityRef,
  fallbackProjectId?: number,
): KimaiActivity | number {
  if (typeof ref === "number") {
    return ref;
  }
  const projectId = ref.project?.id ?? fallbackProjectId ?? 0;
  return {
    id: ref.id,
    name: ref.name ?? String(ref.id),
    projectId,
  };
}

export function mapKimaiTimesheet(raw: KimaiApiTimesheet): KimaiTimesheet {
  const project = mapKimaiProjectRef(raw.project);
  const fallbackProjectId = typeof project === "number" ? project : project.id;
  const activity = mapKimaiActivityRef(raw.activity, fallbackProjectId);
  return {
    id: raw.id,
    begin: raw.begin,
    end: raw.end,
    duration: raw.duration,
    description: raw.description,
    project,
    activity,
  };
}

const KIMAI_COLLECTION_PAGE_SIZE = 500;
const KIMAI_MAX_COLLECTION_PAGES = 20;

function parseTotalCount(response: Response): number | undefined {
  const header = response.headers.get("X-Total-Count");
  if (!header) {
    return undefined;
  }
  const totalCount = Number.parseInt(header, 10);
  return Number.isFinite(totalCount) ? totalCount : undefined;
}

async function fetchKimaiPaginatedCollection<T>({
  apiToken,
  basePath,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  basePath: string;
  fetchFn?: typeof fetch;
}): Promise<{ ok: true; items: T[] } | KimaiClientError> {
  const items: T[] = [];
  let page = 1;

  while (page <= KIMAI_MAX_COLLECTION_PAGES) {
    const separator = basePath.includes("?") ? "&" : "?";
    const result = await kimaiRequest<T[]>({
      apiToken,
      path: `${basePath}${separator}page=${page}&size=${KIMAI_COLLECTION_PAGE_SIZE}`,
      fetchFn,
    });

    if (!result.ok) {
      return result;
    }

    if (!Array.isArray(result.data)) {
      return { ok: false, error: "Kimai returned an invalid response." };
    }

    items.push(...result.data);

    const totalCount = parseTotalCount(result.response);
    if (totalCount !== undefined) {
      if (items.length >= totalCount) {
        break;
      }
    } else if (result.data.length < KIMAI_COLLECTION_PAGE_SIZE) {
      break;
    }

    page += 1;
  }

  return { ok: true, items };
}

async function kimaiRequest<T>({
  apiToken,
  path,
  method = "GET",
  body,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  path: string;
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  fetchFn?: typeof fetch;
}): Promise<KimaiRequestSuccess<T> | KimaiClientError> {
  const baseUrl = getKimaiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      error: "Kimai is not configured. Check KIMAI_BASE_URL.",
    };
  }

  const url = `${baseUrl.replace(/\/$/, "")}${path}`;

  let response: Response;
  try {
    response = await fetchFn(url, {
      method,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      ok: false,
      error: timedOut
        ? "Kimai did not respond in time. Check KIMAI_BASE_URL and network access."
        : "Could not reach Kimai. Check KIMAI_BASE_URL.",
    };
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        status: response.status,
        error:
          "Kimai rejected the API token. Check your token in Integrations.",
      };
    }
    return {
      ok: false,
      status: response.status,
      error: `Kimai request failed (${response.status}). Try again later.`,
    };
  }

  try {
    const data = (await response.json()) as T;
    return { ok: true, data, response };
  } catch {
    return { ok: false, error: "Kimai returned an invalid response." };
  }
}

export async function listKimaiProjects({
  apiToken,
  e2eMockHeader = null,
  fetchFn = fetch,
}: {
  apiToken: string;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
}): Promise<KimaiProjectsResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    return listE2eKimaiProjects();
  }

  const result = await fetchKimaiPaginatedCollection<KimaiApiProject>({
    apiToken,
    basePath: "/api/projects?visible=1",
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    projects: result.items.map((project) => ({
      id: project.id,
      name: project.name,
    })),
  };
}

export async function listAllKimaiActivities({
  apiToken,
  e2eMockHeader = null,
  fetchFn = fetch,
}: {
  apiToken: string;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
}): Promise<KimaiActivitiesResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    const options = fetchE2eKimaiFilterOptions();
    if (!options.ok) {
      return options;
    }
    return { ok: true, activities: options.activities };
  }

  const result = await fetchKimaiPaginatedCollection<KimaiApiActivity>({
    apiToken,
    basePath: "/api/activities?visible=1",
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    activities: result.items.map((activity) => ({
      id: activity.id,
      name: activity.name,
      projectId: activity.project?.id ?? 0,
    })),
  };
}

export async function listKimaiActivities({
  apiToken,
  projectId,
  e2eMockHeader = null,
  fetchFn = fetch,
}: {
  apiToken: string;
  projectId: number;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
}): Promise<KimaiActivitiesResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    return listE2eKimaiActivities(projectId);
  }

  const result = await kimaiRequest<KimaiApiActivity[]>({
    apiToken,
    path: `/api/activities?project=${encodeURIComponent(String(projectId))}&visible=1`,
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    activities: result.data.map((activity) => ({
      id: activity.id,
      name: activity.name,
      projectId: activity.project?.id ?? projectId,
    })),
  };
}

type KimaiApiUser = {
  id?: number;
  username?: string;
  alias?: string;
  title?: string;
};

export async function getKimaiUser({
  apiToken,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  fetchFn?: typeof fetch;
}): Promise<KimaiUserResult> {
  const result = await kimaiRequest<KimaiApiUser>({
    apiToken,
    path: "/api/users/me",
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  if (
    typeof result.data.id !== "number" ||
    typeof result.data.username !== "string"
  ) {
    return { ok: false, error: "Kimai returned an invalid response." };
  }

  const displayName =
    (typeof result.data.alias === "string" && result.data.alias) ||
    (typeof result.data.title === "string" && result.data.title) ||
    result.data.username;

  return {
    ok: true,
    user: {
      id: result.data.id,
      username: result.data.username,
      displayName,
    },
  };
}

/**
 * Verify token via identity + lightweight timesheet list read.
 */
export async function verifyKimaiToken({
  apiToken,
  fetchFn = outboundFetch,
}: {
  apiToken: string;
  fetchFn?: typeof fetch;
}): Promise<KimaiUserResult> {
  const userResult = await getKimaiUser({ apiToken, fetchFn });
  if (!userResult.ok) {
    return userResult;
  }

  const timesheetsResult = await kimaiRequest<KimaiApiTimesheet[]>({
    apiToken,
    path: "/api/timesheets?size=1",
    fetchFn,
  });

  if (!timesheetsResult.ok) {
    if (timesheetsResult.status === 401 || timesheetsResult.status === 403) {
      return {
        ok: false,
        status: timesheetsResult.status,
        error:
          "Kimai token can read your profile but cannot list timesheets. Check permissions.",
      };
    }
    return timesheetsResult;
  }

  return userResult;
}

export async function listKimaiTimesheets({
  apiToken,
  params = {},
  e2eMockHeader = null,
  fetchFn = fetch,
}: {
  apiToken: string;
  params?: KimaiListTimesheetsParams;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
}): Promise<KimaiListTimesheetsResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    return listE2eKimaiTimesheets(params);
  }

  const query = buildKimaiTimesheetsQuery(params);
  const result = await kimaiRequest<KimaiApiTimesheet[]>({
    apiToken,
    path: `/api/timesheets${query}`,
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    timesheets: result.data.map(mapKimaiTimesheet),
    totalCount: parseTotalCount(result.response),
  };
}

export async function getActiveTimesheet({
  apiToken,
  e2eMockHeader = null,
  fetchFn = fetch,
}: {
  apiToken: string;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
}): Promise<KimaiActiveTimesheetResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    return getE2eKimaiActiveTimesheet();
  }

  const result = await kimaiRequest<KimaiApiTimesheet[]>({
    apiToken,
    path: "/api/timesheets/active",
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  const active = result.data[0];
  return {
    ok: true,
    timesheet: active ? mapKimaiTimesheet(active) : null,
  };
}

export async function startTimesheet({
  apiToken,
  projectId,
  activityId,
  description,
  e2eMockHeader = null,
  fetchFn = fetch,
}: {
  apiToken: string;
  projectId: number;
  activityId: number;
  description: string;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
}): Promise<KimaiTimesheetResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    return e2eKimaiStartTimesheet({ projectId, activityId, description });
  }

  const result = await kimaiRequest<KimaiApiTimesheet>({
    apiToken,
    path: "/api/timesheets?full=1",
    method: "POST",
    // Omit begin so Kimai stamps "now" in the API user's timezone. Sending
    // server-local digits (e.g. UTC in Docker) makes Kimai treat them as the
    // user's wall clock and skews elapsed time by the timezone offset.
    body: {
      project: projectId,
      activity: activityId,
      description,
    },
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  return { ok: true, timesheet: mapKimaiTimesheet(result.data) };
}

export async function stopTimesheet({
  apiToken,
  timesheetId,
  e2eMockHeader = null,
  fetchFn = fetch,
}: {
  apiToken: string;
  timesheetId: number;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
}): Promise<KimaiTimesheetResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    return e2eKimaiStopTimesheet(timesheetId);
  }

  const result = await kimaiRequest<KimaiApiTimesheet>({
    apiToken,
    path: `/api/timesheets/${encodeURIComponent(String(timesheetId))}/stop`,
    method: "PATCH",
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  return { ok: true, timesheet: mapKimaiTimesheet(result.data) };
}

export async function restartTimesheet({
  apiToken,
  timesheetId,
  e2eMockHeader = null,
  fetchFn = fetch,
}: {
  apiToken: string;
  timesheetId: number;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
}): Promise<KimaiTimesheetResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    return e2eKimaiRestartTimesheet(timesheetId);
  }

  const result = await kimaiRequest<KimaiApiTimesheet>({
    apiToken,
    path: `/api/timesheets/${encodeURIComponent(String(timesheetId))}/restart`,
    method: "PATCH",
    // Kimai only copies description/tags/rates when copy=all is set.
    body: { copy: "all" },
    fetchFn,
  });

  if (!result.ok) {
    return result;
  }

  return { ok: true, timesheet: mapKimaiTimesheet(result.data) };
}
