import { KIMAI_PAGE_SIZE, type KimaiListParams } from "@/lib/kimai-list-params";
import { outboundFetch } from "@/lib/outbound-fetch";
import {
  buildKimaiTimesheetsQueryFromListParams,
  mapKimaiTimesheetRow,
  type KimaiTimesheetRow,
} from "@/lib/kimai-list-query";
import {
  activitiesForKimaiProject,
  groupKimaiActivitiesByProject,
} from "@/lib/kimai/activity-options";
import {
  listKimaiActivities,
  listKimaiProjects,
  listKimaiTimesheets,
} from "@/lib/kimai/client";
import {
  fetchE2eKimaiAuthFailure,
  fetchE2eKimaiFilterOptions,
  fetchE2eKimaiTimesheets,
  isE2eKimaiAuthFailRequest,
  isE2eKimaiMockRequest,
} from "@/lib/kimai/e2e-mock";
import type { KimaiActivity, KimaiProject } from "@/lib/kimai/types";

export type KimaiTimesheetsFetchResult =
  | {
      ok: true;
      rows: KimaiTimesheetRow[];
      page: number;
      isLast: boolean;
      totalCount?: number;
    }
  | { ok: false; status?: number; error: string };

export type KimaiFilterOptionsFetchResult =
  | {
      ok: true;
      projects: KimaiProject[];
      activities: KimaiActivity[];
    }
  | { ok: false; error: string };

function computeIsLast({
  page,
  pageSize,
  resultCount,
  totalCount,
}: {
  page: number;
  pageSize: number;
  resultCount: number;
  totalCount?: number;
}): boolean {
  if (totalCount !== undefined) {
    return page * pageSize >= totalCount;
  }
  return resultCount < pageSize;
}

export async function fetchKimaiTimesheets({
  apiToken,
  listParams,
  e2eMockHeader = null,
  e2eAuthFailHeader = null,
  fetchFn = outboundFetch,
  now = new Date(),
}: {
  apiToken: string;
  listParams: KimaiListParams;
  e2eMockHeader?: string | null;
  e2eAuthFailHeader?: string | null;
  fetchFn?: typeof fetch;
  now?: Date;
}): Promise<KimaiTimesheetsFetchResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    if (isE2eKimaiAuthFailRequest(e2eAuthFailHeader)) {
      return fetchE2eKimaiAuthFailure();
    }

    const result = fetchE2eKimaiTimesheets(listParams, now);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    return {
      ok: true,
      rows: result.rows,
      page: result.page,
      isLast: result.isLast,
      totalCount: result.totalCount,
    };
  }

  const apiParams = buildKimaiTimesheetsQueryFromListParams(listParams, now);
  const result = await listKimaiTimesheets({
    apiToken,
    params: apiParams,
    e2eMockHeader,
    fetchFn,
  });

  if (!result.ok) {
    return { ok: false, status: result.status, error: result.error };
  }

  const pageSize = apiParams.size ?? KIMAI_PAGE_SIZE;
  const page = listParams.page;

  return {
    ok: true,
    rows: result.timesheets.map((timesheet) =>
      mapKimaiTimesheetRow(timesheet, now),
    ),
    page,
    isLast: computeIsLast({
      page,
      pageSize,
      resultCount: result.timesheets.length,
      totalCount: result.totalCount,
    }),
    totalCount: result.totalCount,
  };
}

export async function fetchKimaiFilterOptions({
  apiToken,
  e2eMockHeader = null,
  fetchFn = outboundFetch,
  activityProjectId,
}: {
  apiToken: string;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
  /** When set, load activities for this project only (avoids huge lists on the dashboard). */
  activityProjectId?: number;
}): Promise<KimaiFilterOptionsFetchResult> {
  if (isE2eKimaiMockRequest(e2eMockHeader)) {
    const options = fetchE2eKimaiFilterOptions();
    if (!options.ok) {
      return options;
    }

    const activities =
      activityProjectId === undefined
        ? []
        : activitiesForKimaiProject(
            groupKimaiActivitiesByProject(options.activities),
            activityProjectId,
          );

    return {
      ok: true,
      projects: options.projects,
      activities,
    };
  }

  const projectsResult = await listKimaiProjects({
    apiToken,
    e2eMockHeader,
    fetchFn,
  });

  if (!projectsResult.ok) {
    return { ok: false, error: projectsResult.error };
  }

  if (activityProjectId === undefined) {
    return {
      ok: true,
      projects: projectsResult.projects,
      activities: [],
    };
  }

  const activitiesResult = await listKimaiActivities({
    apiToken,
    projectId: activityProjectId,
    e2eMockHeader,
    fetchFn,
  });

  if (!activitiesResult.ok) {
    return { ok: false, error: activitiesResult.error };
  }

  return {
    ok: true,
    projects: projectsResult.projects,
    activities: activitiesResult.activities,
  };
}
