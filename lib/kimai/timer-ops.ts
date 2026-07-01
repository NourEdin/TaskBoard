import {
  getActiveTimesheet,
  restartTimesheet,
  startTimesheet,
  stopTimesheet,
  type KimaiActiveTimesheetResult,
  type KimaiTimesheetResult,
} from "@/lib/kimai/client";

type KimaiTimerOpsOptions = {
  apiToken: string;
  e2eMockHeader?: string | null;
  fetchFn?: typeof fetch;
};

export async function fetchKimaiActiveTimesheet({
  apiToken,
  e2eMockHeader = null,
  fetchFn = fetch,
}: KimaiTimerOpsOptions): Promise<KimaiActiveTimesheetResult> {
  return getActiveTimesheet({ apiToken, e2eMockHeader, fetchFn });
}

export async function createKimaiTimesheet({
  apiToken,
  projectId,
  activityId,
  description,
  e2eMockHeader = null,
  fetchFn = fetch,
}: KimaiTimerOpsOptions & {
  projectId: number;
  activityId: number;
  description: string;
}): Promise<KimaiTimesheetResult> {
  return startTimesheet({
    apiToken,
    projectId,
    activityId,
    description,
    e2eMockHeader,
    fetchFn,
  });
}

export async function stopKimaiTimesheet({
  apiToken,
  timesheetId,
  e2eMockHeader = null,
  fetchFn = fetch,
}: KimaiTimerOpsOptions & {
  timesheetId: number;
}): Promise<KimaiTimesheetResult> {
  return stopTimesheet({ apiToken, timesheetId, e2eMockHeader, fetchFn });
}

export async function restartKimaiTimesheet({
  apiToken,
  timesheetId,
  e2eMockHeader = null,
  fetchFn = fetch,
}: KimaiTimerOpsOptions & {
  timesheetId: number;
}): Promise<KimaiTimesheetResult> {
  return restartTimesheet({ apiToken, timesheetId, e2eMockHeader, fetchFn });
}

export async function stopOtherActiveKimaiTimesheets({
  apiToken,
  exceptTimesheetId,
  e2eMockHeader = null,
  fetchFn = fetch,
}: KimaiTimerOpsOptions & {
  exceptTimesheetId?: number;
}): Promise<{ ok: true; stoppedId?: number } | { ok: false; error: string }> {
  const activeResult = await fetchKimaiActiveTimesheet({
    apiToken,
    e2eMockHeader,
    fetchFn,
  });

  if (!activeResult.ok) {
    return activeResult;
  }

  const active = activeResult.timesheet;
  if (!active || active.id === exceptTimesheetId) {
    return { ok: true };
  }

  const stopResult = await stopKimaiTimesheet({
    apiToken,
    timesheetId: active.id,
    e2eMockHeader,
    fetchFn,
  });

  if (!stopResult.ok) {
    return stopResult;
  }

  return { ok: true, stoppedId: active.id };
}
