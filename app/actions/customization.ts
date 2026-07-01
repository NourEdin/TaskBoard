"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getCredential } from "@/lib/integration-credentials";
import { replaceWaitingColumns } from "@/lib/jira-waiting-columns";
import { sanitizeJqlLiteral } from "@/lib/jira";
import { fetchKimaiFilterOptions } from "@/lib/kimai/fetch";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import {
  E2E_KIMAI_MOCK_HEADER,
} from "@/lib/kimai/e2e-mock";
import {
  replaceMappings,
  type KimaiMappingSelection,
} from "@/lib/kimai-mappings";

export type CustomizationActionState = {
  error?: string;
  success?: string;
};

const MAX_WAITING_COLUMN_SELECTIONS = 100;
const MAX_KIMAI_MAPPINGS = 50;

function parseWaitingColumnSelections(formData: FormData) {
  const selections: Array<{ projectKey: string; statusName: string }> = [];
  const rawValues = formData.getAll("waitingColumn");

  for (const rawValue of rawValues) {
    const value = String(rawValue);
    const separatorIndex = value.indexOf("|");
    if (separatorIndex <= 0) {
      continue;
    }

    const projectKey = value.slice(0, separatorIndex).trim();
    const statusName = value.slice(separatorIndex + 1).trim();
    if (
      !projectKey ||
      !statusName ||
      sanitizeJqlLiteral(projectKey) === null ||
      sanitizeJqlLiteral(statusName) === null
    ) {
      continue;
    }

    selections.push({ projectKey, statusName });
  }

  const unique = new Map<string, { projectKey: string; statusName: string }>();
  for (const selection of selections) {
    unique.set(`${selection.projectKey}|${selection.statusName}`, selection);
  }

  return [...unique.values()];
}

export async function saveJiraWaitingColumnsAction(
  _prevState: CustomizationActionState,
  formData: FormData,
): Promise<CustomizationActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in." };
  }

  const selections = parseWaitingColumnSelections(formData);

  if (selections.length > MAX_WAITING_COLUMN_SELECTIONS) {
    return {
      error: `Select at most ${MAX_WAITING_COLUMN_SELECTIONS} waiting columns.`,
    };
  }

  try {
    await replaceWaitingColumns(user.id, selections);
  } catch {
    return { error: "Could not save waiting columns. Try again later." };
  }

  revalidatePath("/");
  revalidatePath("/settings/customization");
  return { success: "Waiting columns saved." };
}

function parseKimaiMappingRows(formData: FormData): KimaiMappingSelection[] {
  const selections: KimaiMappingSelection[] = [];
  const rawValues = formData.getAll("kimaiMappingRow");

  for (const rawValue of rawValues) {
    const value = String(rawValue);
    const separatorIndex = value.indexOf("|");
    const secondSeparatorIndex = value.indexOf("|", separatorIndex + 1);
    if (separatorIndex <= 0 || secondSeparatorIndex <= separatorIndex) {
      continue;
    }

    const jiraProjectKey = value.slice(0, separatorIndex).trim();
    const kimaiProjectId = Number(
      value.slice(separatorIndex + 1, secondSeparatorIndex).trim(),
    );
    const kimaiActivityId = Number(value.slice(secondSeparatorIndex + 1).trim());

    if (
      !jiraProjectKey ||
      sanitizeJqlLiteral(jiraProjectKey) === null ||
      !Number.isInteger(kimaiProjectId) ||
      kimaiProjectId <= 0 ||
      !Number.isInteger(kimaiActivityId) ||
      kimaiActivityId <= 0
    ) {
      continue;
    }

    selections.push({ jiraProjectKey, kimaiProjectId, kimaiActivityId });
  }

  const unique = new Map<string, KimaiMappingSelection>();
  for (const selection of selections) {
    unique.set(selection.jiraProjectKey, selection);
  }

  return [...unique.values()];
}

function validateKimaiMappingSelections(
  selections: KimaiMappingSelection[],
  projects: Array<{ id: number }>,
  activities: Array<{ id: number; projectId: number }>,
): string | null {
  const projectIds = new Set(projects.map((project) => project.id));
  const activityById = new Map(
    activities.map((activity) => [activity.id, activity]),
  );

  for (const selection of selections) {
    if (!projectIds.has(selection.kimaiProjectId)) {
      return `Invalid Kimai project for ${selection.jiraProjectKey}.`;
    }

    const activity = activityById.get(selection.kimaiActivityId);
    if (!activity || activity.projectId !== selection.kimaiProjectId) {
      return `Invalid Kimai activity for ${selection.jiraProjectKey}.`;
    }
  }

  return null;
}

export async function saveKimaiMappingsAction(
  _prevState: CustomizationActionState,
  formData: FormData,
): Promise<CustomizationActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in." };
  }

  const kimaiBaseUrl = getKimaiBaseUrl();
  if (!kimaiBaseUrl) {
    return { error: "Kimai is not configured for this deployment." };
  }

  const apiToken = await getCredential(user.id, "kimai");
  if (!apiToken) {
    return { error: "Connect Kimai on Integrations before saving mappings." };
  }

  const selections = parseKimaiMappingRows(formData);

  if (selections.length > MAX_KIMAI_MAPPINGS) {
    return {
      error: `Save at most ${MAX_KIMAI_MAPPINGS} Kimai mappings.`,
    };
  }

  const requestHeaders = await headers();
  const e2eMockHeader = requestHeaders.get(E2E_KIMAI_MOCK_HEADER);
  const filterOptions = await fetchKimaiFilterOptions({
    apiToken,
    e2eMockHeader,
  });

  if (!filterOptions.ok) {
    return { error: filterOptions.error };
  }

  const activitiesByProject = new Map<number, Array<{ id: number; projectId: number }>>();
  for (const selection of selections) {
    if (activitiesByProject.has(selection.kimaiProjectId)) {
      continue;
    }

    const projectActivities = await fetchKimaiFilterOptions({
      apiToken,
      e2eMockHeader,
      activityProjectId: selection.kimaiProjectId,
    });

    if (!projectActivities.ok) {
      return { error: projectActivities.error };
    }

    activitiesByProject.set(
      selection.kimaiProjectId,
      projectActivities.activities,
    );
  }

  const activities = [...activitiesByProject.values()].flat();
  const validationError = validateKimaiMappingSelections(
    selections,
    filterOptions.projects,
    activities,
  );
  if (validationError) {
    return { error: validationError };
  }

  try {
    await replaceMappings(user.id, selections);
  } catch {
    return { error: "Could not save Kimai mappings. Try again later." };
  }

  revalidatePath("/");
  revalidatePath("/settings/customization");
  return { success: "Kimai mappings saved." };
}
