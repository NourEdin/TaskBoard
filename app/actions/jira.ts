"use server";

import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getCredential } from "@/lib/integration-credentials";
import {
  E2E_JIRA_AUTH_FAIL_HEADER,
  E2E_JIRA_MOCK_HEADER,
  createE2eJiraAuthFailFetch,
  fetchAssignedOpenIssues,
  fetchE2eJiraFixture,
  getJiraSiteUrl,
  isE2eJiraAuthFailRequest,
  isE2eJiraMockRequest,
  type JiraIssue,
} from "@/lib/jira";
import type { JiraListParams } from "@/lib/jira-list-params";

export type LoadMoreJiraIssuesResult =
  | {
      ok: true;
      issues: JiraIssue[];
      isLast: boolean;
      totalCount: number;
      page: number;
    }
  | { ok: false; error: string };

export async function loadMoreJiraIssuesAction(
  listParams: JiraListParams,
  nextPage: number,
): Promise<LoadMoreJiraIssuesResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const apiToken = await getCredential(user.id, "jira");
  const siteUrl = getJiraSiteUrl();

  if (!apiToken) {
    return { ok: false, error: "Jira is not connected." };
  }

  if (!siteUrl) {
    return { ok: false, error: "Jira is not configured." };
  }

  const requestHeaders = await headers();
  const params = { ...listParams, page: nextPage };
  const e2eMock = isE2eJiraMockRequest(
    requestHeaders.get(E2E_JIRA_MOCK_HEADER),
  );
  const result = e2eMock
    ? isE2eJiraAuthFailRequest(
        requestHeaders.get(E2E_JIRA_AUTH_FAIL_HEADER),
      )
      ? await fetchAssignedOpenIssues({
          siteUrl,
          email: user.email,
          apiToken: "e2e-mock-token",
          listParams: params,
          fetchFn: createE2eJiraAuthFailFetch(),
        })
      : fetchE2eJiraFixture(siteUrl, params)
    : await fetchAssignedOpenIssues({
        siteUrl,
        email: user.email,
        apiToken,
        listParams: params,
      });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  return {
    ok: true,
    issues: result.issues,
    isLast: result.isLast,
    totalCount: result.totalCount,
    page: result.page,
  };
}
