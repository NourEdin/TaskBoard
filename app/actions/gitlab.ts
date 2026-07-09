"use server";

import { getCurrentUser } from "@/lib/auth";
import { getGitLabBaseUrl } from "@/lib/gitlab/config";
import {
  getGitLabUser,
  listGitLabMergeRequests,
  type GitLabMergeRequest,
} from "@/lib/gitlab/client";
import { getCredential } from "@/lib/integration-credentials";
import {
  sanitizeGitLabListParams,
  type GitLabListParams,
} from "@/lib/gitlab-list-params";

export type LoadMoreGitLabMergeRequestsResult =
  | {
      ok: true;
      mergeRequests: GitLabMergeRequest[];
      isLast: boolean;
      totalCount: number;
      page: number;
    }
  | { ok: false; error: string };

export async function loadMoreGitLabMergeRequestsAction(
  listParams: GitLabListParams,
  nextPage: number,
): Promise<LoadMoreGitLabMergeRequestsResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const apiToken = await getCredential(user.id, "gitlab");
  const baseUrl = getGitLabBaseUrl();

  if (!apiToken) {
    return { ok: false, error: "GitLab is not connected." };
  }

  if (!baseUrl) {
    return { ok: false, error: "GitLab is not configured." };
  }

  const userResult = await getGitLabUser({ apiToken });
  if (!userResult.ok) {
    return { ok: false, error: userResult.error };
  }

  const params = sanitizeGitLabListParams(listParams, { page: nextPage });
  const result = await listGitLabMergeRequests({
    apiToken,
    userId: userResult.user.id,
    queue: params.queue,
    filters: params.filters,
    search: params.search,
    sort: params.sort,
    page: params.page,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  return {
    ok: true,
    mergeRequests: result.mergeRequests,
    isLast: result.isLast,
    totalCount: result.totalCount,
    page: result.page,
  };
}
