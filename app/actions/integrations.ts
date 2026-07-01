"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  deleteCredential,
  upsertCredential,
} from "@/lib/integration-credentials";

export type IntegrationActionState = {
  error?: string;
  success?: string;
};

export async function saveJiraTokenAction(
  _prevState: IntegrationActionState,
  formData: FormData,
): Promise<IntegrationActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in." };
  }

  const token = String(formData.get("apiToken") ?? "").trim();
  if (!token) {
    return { error: "API token is required." };
  }
  if (token.length > 512) {
    return { error: "API token is too long." };
  }

  try {
    await upsertCredential(user.id, "jira", token);
  } catch {
    return { error: "Could not save token. Check server configuration." };
  }

  revalidatePath("/");
  revalidatePath("/settings/integrations");
  return { success: "Jira API token saved." };
}

export async function clearJiraTokenAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) {
    return;
  }

  await deleteCredential(user.id, "jira");
  revalidatePath("/");
  revalidatePath("/settings/integrations");
}

export async function saveKimaiTokenAction(
  _prevState: IntegrationActionState,
  formData: FormData,
): Promise<IntegrationActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in." };
  }

  const token = String(formData.get("apiToken") ?? "").trim();
  if (!token) {
    return { error: "API token is required." };
  }
  if (token.length > 512) {
    return { error: "API token is too long." };
  }

  try {
    await upsertCredential(user.id, "kimai", token);
  } catch {
    return { error: "Could not save token. Check server configuration." };
  }

  revalidatePath("/");
  revalidatePath("/settings/integrations");
  return { success: "Kimai API token saved." };
}

export async function clearKimaiTokenAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) {
    return;
  }

  await deleteCredential(user.id, "kimai");
  revalidatePath("/");
  revalidatePath("/settings/integrations");
}
