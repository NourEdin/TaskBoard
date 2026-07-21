import Link from "next/link";
import { headers } from "next/headers";
import { IntegrationAuthError } from "@/app/components/integration-auth-error";
import { JiraIcon } from "@/app/components/jira-icon";
import { JiraIssueList } from "@/app/components/jira-issue-list";
import { JiraListFrame } from "@/app/components/jira-list-frame";
import { JiraListToolbar } from "@/app/components/jira-list-toolbar";
import { isIntegrationAuthError } from "@/lib/integration-auth-error";
import {
  E2E_JIRA_AUTH_FAIL_HEADER,
  E2E_JIRA_MOCK_HEADER,
  createE2eJiraAuthFailFetch,
  fetchAssignedOpenIssues,
  fetchE2eJiraFixture,
  getJiraSiteUrl,
  isE2eJiraAuthFailRequest,
  isE2eJiraMockRequest,
} from "@/lib/jira";
import { getCredential } from "@/lib/integration-credentials";
import {
  buildJiraListQuery,
  hasActiveJiraListFilters,
  parseJiraListParams,
} from "@/lib/jira-list-params";

type JiraSectionProps = {
  userId: string;
  userEmail: string;
  searchParams: Record<string, string | string[] | undefined>;
};

export async function JiraSection({
  userId,
  userEmail,
  searchParams,
}: JiraSectionProps) {
  const listParams = parseJiraListParams(searchParams);
  const listKey = buildJiraListQuery(listParams).replace(/^\?/, "") || "default";
  let body: React.ReactNode;
  let toolbar: React.ReactNode = null;
  let initialVisibleCount = 0;

  try {
    const apiToken = await getCredential(userId, "jira");
    const siteUrl = getJiraSiteUrl();

    if (!apiToken) {
      body = (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Connect Jira to see your assigned open issues.{" "}
          <Link
            href="/settings/integrations"
            className="font-medium text-primary hover:underline"
          >
            Add your API token
          </Link>
          .
        </p>
      );
    } else if (!siteUrl) {
      body = (
        <p className="px-4 py-6 text-sm text-destructive" role="alert">
          Jira is not configured. Ask your administrator to set JIRA_SITE_URL.
        </p>
      );
    } else {
      const requestHeaders = await headers();
      const e2eMock = isE2eJiraMockRequest(
        requestHeaders.get(E2E_JIRA_MOCK_HEADER),
      );
      const result = e2eMock
        ? isE2eJiraAuthFailRequest(
            requestHeaders.get(E2E_JIRA_AUTH_FAIL_HEADER),
          )
          ? await fetchAssignedOpenIssues({
              siteUrl,
              email: userEmail,
              apiToken: "e2e-mock-token",
              listParams,
              fetchFn: createE2eJiraAuthFailFetch(),
            })
          : fetchE2eJiraFixture(siteUrl, listParams)
        : await fetchAssignedOpenIssues({
            siteUrl,
            email: userEmail,
            apiToken,
            listParams,
          });

      if (!result.ok) {
        body = isIntegrationAuthError(result) ? (
          <IntegrationAuthError />
        ) : (
          <p className="px-4 py-6 text-sm text-destructive" role="alert">
            {result.error}
          </p>
        );
      } else {
        const showToolbar =
          result.issues.length > 0 ||
          hasActiveJiraListFilters(listParams) ||
          result.filterOptions.projects.length > 0;

        if (showToolbar) {
          toolbar = (
            <JiraListToolbar
              listParams={listParams}
              filterOptions={result.filterOptions}
              totalCount={result.totalCount}
            />
          );
        }

        initialVisibleCount = result.issues.length;

        if (result.issues.length === 0) {
          body = (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              {hasActiveJiraListFilters(listParams)
                ? "No open issues match your search or filters."
                : "No open issues assigned to you in Jira."}
            </p>
          );
        } else {
          body = (
            <JiraIssueList
              key={listKey}
              initialIssues={result.issues}
              listParams={listParams}
              initialPage={result.page}
              initialIsLast={result.isLast}
            />
          );
        }
      }
    }
  } catch {
    body = (
      <p className="px-4 py-6 text-sm text-destructive" role="alert">
        Could not load Jira issues. Try again later.
      </p>
    );
  }

  return (
    <section aria-labelledby="jira-heading">
      <h2
        id="jira-heading"
        className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        <JiraIcon className="size-6 shrink-0" />
        Jira
      </h2>
      <JiraListFrame
        listParams={listParams}
        initialVisibleCount={initialVisibleCount}
      >
        {toolbar}
        {body}
      </JiraListFrame>
    </section>
  );
}
