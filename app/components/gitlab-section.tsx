import Link from "next/link";
import { headers } from "next/headers";
import { GitLabIcon } from "@/app/components/gitlab-icon";
import { GitLabListFrame } from "@/app/components/gitlab-list-frame";
import { GitLabListToolbar } from "@/app/components/gitlab-list-toolbar";
import { GitLabMrList } from "@/app/components/gitlab-mr-list";
import { IntegrationAuthError } from "@/app/components/integration-auth-error";
import { getGitLabBaseUrl } from "@/lib/gitlab/config";
import {
  fetchGitLabFilterOptions,
  getGitLabUser,
  listGitLabMergeRequests,
} from "@/lib/gitlab/client";
import {
  E2E_GITLAB_AUTH_FAIL_HEADER,
  E2E_GITLAB_MOCK_HEADER,
  fetchE2eGitLabAuthFailure,
  fetchE2eGitLabFilterOptions,
  fetchE2eGitLabFixture,
  getE2eGitLabUser,
  isE2eGitLabAuthFailRequest,
  isE2eGitLabMockRequest,
} from "@/lib/gitlab/e2e-mock";
import { isIntegrationAuthError } from "@/lib/integration-auth-error";
import { getCredential } from "@/lib/integration-credentials";
import {
  buildGitLabListQuery,
  hasActiveGitLabListFilters,
  parseGitLabListParams,
} from "@/lib/gitlab-list-params";

type GitLabSectionProps = {
  userId: string;
  searchParams: Record<string, string | string[] | undefined>;
};

export async function GitLabSection({
  userId,
  searchParams,
}: GitLabSectionProps) {
  const listParams = parseGitLabListParams(searchParams);
  const listKey =
    buildGitLabListQuery(listParams).replace(/^\?/, "") || "default";
  let body: React.ReactNode;
  let toolbar: React.ReactNode = null;
  let initialVisibleCount = 0;

  try {
    const apiToken = await getCredential(userId, "gitlab");
    const baseUrl = getGitLabBaseUrl();

    if (!apiToken) {
      body = (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Connect GitLab to see merge requests pending my review or created by me.{" "}
          <Link
            href="/settings/integrations"
            className="font-medium text-primary hover:underline"
          >
            Add my API token
          </Link>
          .
        </p>
      );
    } else if (!baseUrl) {
      body = (
        <p className="px-4 py-6 text-sm text-destructive" role="alert">
          GitLab is not configured. Ask your administrator to set GITLAB_BASE_URL.
        </p>
      );
    } else {
      const requestHeaders = await headers();
      const e2eGitLabMock = isE2eGitLabMockRequest(
        requestHeaders.get(E2E_GITLAB_MOCK_HEADER),
      );
      const e2eAuthFail =
        e2eGitLabMock &&
        isE2eGitLabAuthFailRequest(
          requestHeaders.get(E2E_GITLAB_AUTH_FAIL_HEADER),
        );

      const userResult = e2eAuthFail
        ? fetchE2eGitLabAuthFailure()
        : e2eGitLabMock
          ? getE2eGitLabUser()
          : await getGitLabUser({ apiToken });

      if (!userResult.ok) {
        body = isIntegrationAuthError(userResult) ? (
          <IntegrationAuthError />
        ) : (
          <p className="px-4 py-6 text-sm text-destructive" role="alert">
            {userResult.error}
          </p>
        );
      } else {
        const [mergeRequestsResult, filterOptionsResult] = e2eGitLabMock
          ? [
              fetchE2eGitLabFixture(baseUrl, listParams),
              fetchE2eGitLabFilterOptions(baseUrl),
            ]
          : await Promise.all([
              listGitLabMergeRequests({
                apiToken,
                userId: userResult.user.id,
                queue: listParams.queue,
                filters: listParams.filters,
                search: listParams.search,
                sort: listParams.sort,
                page: listParams.page,
              }),
              fetchGitLabFilterOptions({
                apiToken,
                userId: userResult.user.id,
              }),
            ]);

        if (!mergeRequestsResult.ok) {
          body = isIntegrationAuthError(mergeRequestsResult) ? (
            <IntegrationAuthError />
          ) : (
            <p className="px-4 py-6 text-sm text-destructive" role="alert">
              {mergeRequestsResult.error}
            </p>
          );
        } else {
          const filterOptions = {
            projectPaths: filterOptionsResult.ok
              ? filterOptionsResult.projectPaths
              : [],
          };

          const showToolbar =
            mergeRequestsResult.mergeRequests.length > 0 ||
            hasActiveGitLabListFilters(listParams) ||
            filterOptions.projectPaths.length > 0;

          if (showToolbar) {
            toolbar = (
              <GitLabListToolbar
                listParams={listParams}
                filterOptions={filterOptions}
                totalCount={mergeRequestsResult.totalCount}
              />
            );
          }

          initialVisibleCount = mergeRequestsResult.mergeRequests.length;

          if (mergeRequestsResult.mergeRequests.length === 0) {
            body = (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                {hasActiveGitLabListFilters(listParams)
                  ? "No merge requests match my search or filters."
                  : "No open merge requests pending my review or created by me."}
              </p>
            );
          } else {
            body = (
              <GitLabMrList
                key={listKey}
                initialMergeRequests={mergeRequestsResult.mergeRequests}
                listParams={listParams}
                initialPage={mergeRequestsResult.page}
                initialIsLast={mergeRequestsResult.isLast}
              />
            );
          }
        }
      }
    }
  } catch {
    body = (
      <p className="px-4 py-6 text-sm text-destructive" role="alert">
        Could not load GitLab merge requests. Try again later.
      </p>
    );
  }

  return (
    <section aria-labelledby="gitlab-heading">
      <h2
        id="gitlab-heading"
        className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        <GitLabIcon className="size-6 shrink-0" />
        GitLab
      </h2>
      <GitLabListFrame
        listKey={listKey}
        listParams={listParams}
        initialVisibleCount={initialVisibleCount}
      >
        {toolbar}
        {body}
      </GitLabListFrame>
    </section>
  );
}
