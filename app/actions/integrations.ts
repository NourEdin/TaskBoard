"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getGitLabBaseUrl } from "@/lib/gitlab/config";
import { verifyGitLabToken } from "@/lib/gitlab/client";
import {
  E2E_GITLAB_AUTH_FAIL_HEADER,
  E2E_GITLAB_MOCK_HEADER,
  isE2eGitLabAuthFailRequest,
  isE2eGitLabMockRequest,
  verifyE2eGitLabToken,
} from "@/lib/gitlab/e2e-mock";
import {
  deleteCredential,
  getCredential,
  upsertCredential,
} from "@/lib/integration-credentials";
import {
  E2E_JIRA_AUTH_FAIL_HEADER,
  E2E_JIRA_MOCK_HEADER,
  createE2eJiraAuthFailFetch,
  getJiraSiteUrl,
  isE2eJiraAuthFailRequest,
  isE2eJiraMockRequest,
  verifyE2eJiraToken,
  verifyJiraToken,
} from "@/lib/jira";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import { verifyKimaiToken } from "@/lib/kimai/client";
import {
  E2E_KIMAI_AUTH_FAIL_HEADER,
  E2E_KIMAI_MOCK_HEADER,
  isE2eKimaiAuthFailRequest,
  isE2eKimaiMockRequest,
  verifyE2eKimaiToken,
} from "@/lib/kimai/e2e-mock";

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
  const e2eMock = isE2eGitLabMockRequest(
    requestHeaders.get(E2E_GITLAB_MOCK_HEADER),
  );
  const result = e2eMock
    ? verifyE2eGitLabToken(
        isE2eGitLabAuthFailRequest(
          requestHeaders.get(E2E_GITLAB_AUTH_FAIL_HEADER),
        ),
      )
    : await verifyGitLabToken({ apiToken: token });
  if (!result.ok) {
    return { error: result.error };
  }

  return {
    success: `Connected as ${result.user.name} (@${result.user.username}). Token can read merge requests.`,
  };
}

export async function testJiraTokenAction(
  _prevState: IntegrationActionState,
): Promise<IntegrationActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in." };
  }

  const siteUrl = getJiraSiteUrl();
  if (!siteUrl) {
    return {
      error:
        "Jira is not configured. Ask your administrator to set JIRA_SITE_URL.",
    };
  }

  const token = await getCredential(user.id, "jira");
  if (!token) {
    return { error: "No Jira token saved. Save a token first." };
  }

  const requestHeaders = await headers();
  const e2eMock = isE2eJiraMockRequest(
    requestHeaders.get(E2E_JIRA_MOCK_HEADER),
  );
  const authFail = isE2eJiraAuthFailRequest(
    requestHeaders.get(E2E_JIRA_AUTH_FAIL_HEADER),
  );
  const result = e2eMock
    ? authFail
      ? await verifyJiraToken({
          siteUrl,
          email: user.email,
          apiToken: token,
          fetchFn: createE2eJiraAuthFailFetch(),
        })
      : verifyE2eJiraToken()
    : await verifyJiraToken({
        siteUrl,
        email: user.email,
        apiToken: token,
      });
  if (!result.ok) {
    return { error: result.error };
  }

  return {
    success: `Connected as ${result.user.displayName}. Token can read assigned issues.`,
  };
}

export async function testKimaiTokenAction(
  _prevState: IntegrationActionState,
): Promise<IntegrationActionState> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in." };
  }

  if (!getKimaiBaseUrl()) {
    return {
      error:
        "Kimai is not configured. Ask your administrator to set KIMAI_BASE_URL.",
    };
  }

  const token = await getCredential(user.id, "kimai");
  if (!token) {
    return { error: "No Kimai token saved. Save a token first." };
  }

  const requestHeaders = await headers();
  const e2eMock = isE2eKimaiMockRequest(
    requestHeaders.get(E2E_KIMAI_MOCK_HEADER),
  );
  const result = e2eMock
    ? verifyE2eKimaiToken(
        isE2eKimaiAuthFailRequest(
          requestHeaders.get(E2E_KIMAI_AUTH_FAIL_HEADER),
        ),
      )
    : await verifyKimaiToken({ apiToken: token });
  if (!result.ok) {
    return { error: result.error };
  }

  return {
    success: `Connected as ${result.user.displayName} (@${result.user.username}). Token can read timesheets.`,
  };
}
