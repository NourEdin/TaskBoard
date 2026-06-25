"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { replaceWaitingColumns } from "@/lib/jira-waiting-columns";
import { sanitizeJqlLiteral } from "@/lib/jira";

export type CustomizationActionState = {
  error?: string;
  success?: string;
};

const MAX_WAITING_COLUMN_SELECTIONS = 100;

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
