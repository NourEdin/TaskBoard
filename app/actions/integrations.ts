"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getGitLabBaseUrl } from "@/lib/gitlab/config";
import { verifyGitLabToken } from "@/lib/gitlab/client";
import {
  E2E_GITLAB_MOCK_HEADER,
  isE2eGitLabMockRequest,
  verifyE2eGitLabToken,
} from "@/lib/gitlab/e2e-mock";
import {
  deleteCredential,
  getCredential,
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

export async function saveGitLabTokenAction(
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
    await upsertCredential(user.id, "gitlab", token);
  } catch {
    return { error: "Could not save token. Check server configuration." };
  }

  revalidatePath("/");
  revalidatePath("/settings/integrations");
  return { success: "GitLab API token saved." };
}

export async function clearGitLabTokenAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) {
    return;
  }

  await deleteCredential(user.id, "gitlab");
  revalidatePath("/");
  revalidatePath("/settings/integrations");
}

export async function testGitLabTokenAction(
  _prevState: IntegrationActionState,
): Promise<IntegrationActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in." };
  }

  if (!getGitLabBaseUrl()) {
    return {
      error:
        "GitLab is not configured. Ask your administrator to set GITLAB_BASE_URL.",
    };
  }

  const token = await getCredential(user.id, "gitlab");
  if (!token) {
    return { error: "No GitLab token saved. Save a token first." };
  }

  const requestHeaders = await headers();
  const result = isE2eGitLabMockRequest(
    requestHeaders.get(E2E_GITLAB_MOCK_HEADER),
  )
    ? verifyE2eGitLabToken()
    : await verifyGitLabToken({ apiToken: token });
  if (!result.ok) {
    return { error: result.error };
  }

  return {
    success: `Connected as ${result.user.name} (@${result.user.username}). Token can read merge requests.`,
  };
}
