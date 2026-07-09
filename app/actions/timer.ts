"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getCredential } from "@/lib/integration-credentials";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import { buildTimesheetDescription } from "@/lib/kimai/description";
import {
  E2E_KIMAI_MOCK_HEADER,
} from "@/lib/kimai/e2e-mock";
import type { ActiveTimerState, TimerTaskRef } from "@/lib/kimai/types";
import {
  createKimaiTimesheet,
  fetchKimaiActiveTimesheet,
  restartKimaiTimesheet,
  stopKimaiTimesheet,
  stopOtherActiveKimaiTimesheets,
} from "@/lib/kimai/timer-ops";
import {
  TIMER_MAPPING_REQUIRED_ERROR,
  toActiveTimerState,
  freshActiveTimerState,
  validateTimerTaskRef,
} from "@/lib/kimai/timer-task";

import { mapKimaiTimesheetRow } from "@/lib/kimai-list-query";
import type { KimaiTimesheetRow } from "@/lib/kimai-list-query";
import { resolveKimaiTarget, upsertMapping } from "@/lib/kimai-mappings";

export type TimerActionResult =
  | { ok: true; active: ActiveTimerState | null; stoppedRow?: KimaiTimesheetRow }
  | { ok: false; error: string };

type KimaiSessionContext =
  | { ok: true; userId: string; apiToken: string; e2eMockHeader: string | null }
  | { ok: false; error: string };

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}

async function requireKimaiSession(): Promise<KimaiSessionContext> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  if (!getKimaiBaseUrl()) {
    return { ok: false, error: "Kimai is not configured." };
  }

  const apiToken = await getCredential(user.id, "kimai");
  if (!apiToken) {
    return { ok: false, error: "Connect Kimai in Integrations before using the timer." };
  }

  const requestHeaders = await headers();
  return {
    ok: true,
    userId: user.id,
    apiToken,
    e2eMockHeader: requestHeaders.get(E2E_KIMAI_MOCK_HEADER),
  };
}

function resolveKimaiProjectActivity({
  mapping,
  projectId,
  activityId,
}: {
  mapping: Awaited<ReturnType<typeof resolveKimaiTarget>>;
  projectId?: number;
  activityId?: number;
}): { projectId: number; activityId: number } | { error: string } {
  if (mapping) {
    return {
      projectId: mapping.kimaiProjectId,
      activityId: mapping.kimaiActivityId,
    };
  }

  if (!isPositiveInteger(projectId) || !isPositiveInteger(activityId)) {
    return {
      error: TIMER_MAPPING_REQUIRED_ERROR,
    };
  }

  return { projectId, activityId };
}

export async function startTimerAction({
  task,
  projectId,
  activityId,
  rememberMapping = false,
}: {
  task: TimerTaskRef;
  projectId?: number;
  activityId?: number;
  rememberMapping?: boolean;
}): Promise<TimerActionResult> {
  const session = await requireKimaiSession();
  if (!session.ok) {
    return session;
  }

  const taskError = validateTimerTaskRef(task);
  if (taskError) {
    return { ok: false, error: taskError };
  }

  const mapping = await resolveKimaiTarget(session.userId, task);
  const target = resolveKimaiProjectActivity({
    mapping,
    projectId,
    activityId,
  });
  if ("error" in target) {
    return { ok: false, error: target.error };
  }

  const activeBefore = await fetchKimaiActiveTimesheet({
    apiToken: session.apiToken,
    e2eMockHeader: session.e2eMockHeader,
  });
  if (!activeBefore.ok) {
    return { ok: false, error: activeBefore.error };
  }

  const hadActive = activeBefore.timesheet !== null;

  const stopResult = await stopOtherActiveKimaiTimesheets({
    apiToken: session.apiToken,
    e2eMockHeader: session.e2eMockHeader,
  });
  if (!stopResult.ok) {
    return { ok: false, error: stopResult.error };
  }

  const startResult = await createKimaiTimesheet({
    apiToken: session.apiToken,
    projectId: target.projectId,
    activityId: target.activityId,
    description: buildTimesheetDescription(task),
    e2eMockHeader: session.e2eMockHeader,
  });

  if (!startResult.ok) {
    if (hadActive) {
      return {
        ok: false,
        error: `Stopped the previous timer but could not start a new one: ${startResult.error}`,
      };
    }
    return { ok: false, error: startResult.error };
  }

  if (
    rememberMapping &&
    !mapping
  ) {
    try {
      if (task.source === "jira" && task.jiraProjectKey) {
        await upsertMapping(
          session.userId,
          "jira",
          task.jiraProjectKey,
          target.projectId,
          target.activityId,
        );
      } else if (task.source === "gitlab" && task.gitlabProjectPath) {
        await upsertMapping(
          session.userId,
          "gitlab",
          task.gitlabProjectPath,
          target.projectId,
          target.activityId,
        );
      }
    } catch {
      return {
        ok: false,
        error: "Timer started but could not save the Kimai mapping.",
      };
    }
  }

  revalidatePath("/");
  return {
    ok: true,
    active: freshActiveTimerState(startResult.timesheet),
  };
}

export async function restartTimesheetAction({
  timesheetId,
}: {
  timesheetId: number;
}): Promise<TimerActionResult> {
  const session = await requireKimaiSession();
  if (!session.ok) {
    return session;
  }

  if (!isPositiveInteger(timesheetId)) {
    return { ok: false, error: "Invalid timesheet id." };
  }

  const stopResult = await stopOtherActiveKimaiTimesheets({
    apiToken: session.apiToken,
    exceptTimesheetId: timesheetId,
    e2eMockHeader: session.e2eMockHeader,
  });
  if (!stopResult.ok) {
    return { ok: false, error: stopResult.error };
  }

  const restartResult = await restartKimaiTimesheet({
    apiToken: session.apiToken,
    timesheetId,
    e2eMockHeader: session.e2eMockHeader,
  });

  if (!restartResult.ok) {
    if (stopResult.stoppedId !== undefined) {
      return {
        ok: false,
        error: `Stopped the previous timer but could not restart the entry: ${restartResult.error}`,
      };
    }
    return { ok: false, error: restartResult.error };
  }

  revalidatePath("/");
  return {
    ok: true,
    active: freshActiveTimerState(restartResult.timesheet),
  };
}

export async function stopTimerAction({
  timesheetId,
}: {
  timesheetId?: number;
} = {}): Promise<TimerActionResult> {
  const session = await requireKimaiSession();
  if (!session.ok) {
    return session;
  }

  let targetId = timesheetId;
  if (targetId !== undefined) {
    if (!isPositiveInteger(targetId)) {
      return { ok: false, error: "Invalid timesheet id." };
    }
  } else {
    const activeResult = await fetchKimaiActiveTimesheet({
      apiToken: session.apiToken,
      e2eMockHeader: session.e2eMockHeader,
    });
    if (!activeResult.ok) {
      return { ok: false, error: activeResult.error };
    }
    if (!activeResult.timesheet) {
      return { ok: true, active: null };
    }
    targetId = activeResult.timesheet.id;
  }

  const stopResult = await stopKimaiTimesheet({
    apiToken: session.apiToken,
    timesheetId: targetId,
    e2eMockHeader: session.e2eMockHeader,
  });

  if (!stopResult.ok) {
    return { ok: false, error: stopResult.error };
  }

  revalidatePath("/");
  return {
    ok: true,
    active: null,
    stoppedRow: mapKimaiTimesheetRow(stopResult.timesheet),
  };
}

export async function getActiveTimerAction(): Promise<TimerActionResult> {
  const session = await requireKimaiSession();
  if (!session.ok) {
    return session;
  }

  const activeResult = await fetchKimaiActiveTimesheet({
    apiToken: session.apiToken,
    e2eMockHeader: session.e2eMockHeader,
  });

  if (!activeResult.ok) {
    return { ok: false, error: activeResult.error };
  }

  if (!activeResult.timesheet) {
    return { ok: true, active: null };
  }

  return {
    ok: true,
    active: toActiveTimerState(activeResult.timesheet),
  };
}
