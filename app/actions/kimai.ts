"use server";

import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getCredential } from "@/lib/integration-credentials";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import { E2E_KIMAI_MOCK_HEADER } from "@/lib/kimai/e2e-mock";
import { fetchKimaiFilterOptions, fetchKimaiTimesheets } from "@/lib/kimai/fetch";
import type { KimaiTimesheetRow } from "@/lib/kimai-list-query";
import {
  sanitizeKimaiListParams,
  type KimaiListParams,
} from "@/lib/kimai-list-params";
import type { KimaiActivity, KimaiProject } from "@/lib/kimai/types";

export type LoadMoreKimaiTimesheetsResult =
  | {
      ok: true;
      rows: KimaiTimesheetRow[];
      isLast: boolean;
      totalCount?: number;
      page: number;
    }
  | { ok: false; error: string };

export type LoadKimaiFilterOptionsResult =
  | {
      ok: true;
      projects: KimaiProject[];
      activities: KimaiActivity[];
    }
  | { ok: false; error: string };

export type LoadKimaiActivitiesForProjectResult =
  | { ok: true; activities: KimaiActivity[] }
  | { ok: false; error: string };

export async function loadKimaiFilterOptionsAction(): Promise<LoadKimaiFilterOptionsResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const apiToken = await getCredential(user.id, "kimai");
  if (!apiToken) {
    return { ok: false, error: "Connect Kimai in Integrations before starting a timer." };
  }

  if (!getKimaiBaseUrl()) {
    return {
      ok: false,
      error: "Kimai is not configured. Ask your administrator to set KIMAI_BASE_URL.",
    };
  }

  const requestHeaders = await headers();
  return fetchKimaiFilterOptions({
    apiToken,
    e2eMockHeader: requestHeaders.get(E2E_KIMAI_MOCK_HEADER),
  });
}

export async function loadKimaiActivitiesForProjectAction(
  projectId: number,
): Promise<LoadKimaiActivitiesForProjectResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  if (!Number.isInteger(projectId) || projectId <= 0) {
    return { ok: false, error: "Invalid Kimai project." };
  }

  const apiToken = await getCredential(user.id, "kimai");
  if (!apiToken) {
    return { ok: false, error: "Connect Kimai in Integrations before starting a timer." };
  }

  if (!getKimaiBaseUrl()) {
    return {
      ok: false,
      error: "Kimai is not configured. Ask your administrator to set KIMAI_BASE_URL.",
    };
  }

  const requestHeaders = await headers();
  const result = await fetchKimaiFilterOptions({
    apiToken,
    e2eMockHeader: requestHeaders.get(E2E_KIMAI_MOCK_HEADER),
    activityProjectId: projectId,
  });

  if (!result.ok) {
    return result;
  }

  return { ok: true, activities: result.activities };
}

export async function loadMoreKimaiTimesheetsAction(
  listParams: KimaiListParams,
  nextPage: number,
): Promise<LoadMoreKimaiTimesheetsResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const apiToken = await getCredential(user.id, "kimai");

  if (!apiToken) {
    return { ok: false, error: "Kimai is not connected." };
  }

  if (!getKimaiBaseUrl()) {
    return { ok: false, error: "Kimai is not configured." };
  }

  if (!Number.isInteger(nextPage) || nextPage <= 0) {
    return { ok: false, error: "Invalid page." };
  }

  const requestHeaders = await headers();
  const params = sanitizeKimaiListParams(listParams, { page: nextPage });
  const result = await fetchKimaiTimesheets({
    apiToken,
    listParams: params,
    e2eMockHeader: requestHeaders.get(E2E_KIMAI_MOCK_HEADER),
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  return {
    ok: true,
    rows: result.rows,
    isLast: result.isLast,
    totalCount: result.totalCount,
    page: result.page,
  };
}
