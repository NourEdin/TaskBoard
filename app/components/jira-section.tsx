import Link from "next/link";
import { headers } from "next/headers";
import { JiraIssueRow } from "@/app/components/jira-issue-row";
import { JiraListFrame } from "@/app/components/jira-list-frame";
import { JiraListToolbar } from "@/app/components/jira-list-toolbar";
import {
  E2E_JIRA_MOCK_HEADER,
  fetchAssignedOpenIssues,
  fetchE2eJiraFixture,
  getJiraSiteUrl,
  isE2eJiraMockRequest,
} from "@/lib/jira";
import { getCredential } from "@/lib/integration-credentials";
import {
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
  let body: React.ReactNode;
  let toolbar: React.ReactNode = null;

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
      const result = isE2eJiraMockRequest(
        requestHeaders.get(E2E_JIRA_MOCK_HEADER),
      )
        ? fetchE2eJiraFixture(siteUrl, listParams)
        : await fetchAssignedOpenIssues({
            siteUrl,
            email: userEmail,
            apiToken,
            listParams,
          });

      if (!result.ok) {
        body = (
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
              page={result.page}
              hasNextPage={!result.isLast}
              totalCount={result.totalCount}
              visibleCount={result.issues.length}
            />
          );
        }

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
            <ul>
              {result.issues.map((issue) => (
                <JiraIssueRow key={issue.key} issue={issue} />
              ))}
            </ul>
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
        className="font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        Jira
      </h2>
      <JiraListFrame listParams={listParams}>
        {toolbar}
        {body}
      </JiraListFrame>
    </section>
  );
}
