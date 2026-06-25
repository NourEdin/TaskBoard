import Link from "next/link";
import { headers } from "next/headers";
import { FocusCard } from "@/app/components/focus-card";
import {
  E2E_JIRA_MOCK_HEADER,
  fetchE2eFocusFixture,
  fetchFocusJiraIssues,
  getJiraSiteUrl,
  getStaleReviewDays,
  isE2eJiraMockRequest,
  type FocusJiraIssue,
} from "@/lib/jira";
import {
  filterDismissedItems,
  getDismissals,
  isDismissalActive,
} from "@/lib/focus-dismissals";
import { getCredential } from "@/lib/integration-credentials";
import { getWaitingColumns } from "@/lib/jira-waiting-columns";

type FocusSectionProps = {
  userId: string;
  userEmail: string;
};

export async function FocusSection({ userId, userEmail }: FocusSectionProps) {
  let body: React.ReactNode;

  try {
    const apiToken = await getCredential(userId, "jira");
    const siteUrl = getJiraSiteUrl();
    const waitingColumns = (await getWaitingColumns(userId)).map((column) => ({
      projectKey: column.projectKey,
      statusName: column.statusName,
    }));
    const dismissals = await getDismissals(userId);
    const now = new Date();

    if (!apiToken) {
      body = (
        <div className="mt-2 rounded-2xl border border-border bg-card px-3 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            Connect Jira to see your top priority work.{" "}
            <Link
              href="/settings/integrations"
              className="font-medium text-primary hover:underline"
            >
              Add your API token
            </Link>
            .
          </p>
        </div>
      );
    } else if (!siteUrl) {
      body = (
        <div className="mt-2 rounded-2xl border border-border bg-card px-3 py-6 text-center">
          <p className="text-sm text-destructive" role="alert">
            Jira is not configured. Ask your administrator to set JIRA_SITE_URL.
          </p>
        </div>
      );
    } else {
      const requestHeaders = await headers();
      const result = isE2eJiraMockRequest(
        requestHeaders.get(E2E_JIRA_MOCK_HEADER),
      )
        ? fetchE2eFocusFixture(siteUrl, waitingColumns, getStaleReviewDays())
        : await fetchFocusJiraIssues({
            siteUrl,
            email: userEmail,
            apiToken,
            waitingColumns,
          });

      if (!result.ok) {
        body = (
          <div className="mt-2 rounded-2xl border border-border bg-card px-3 py-6 text-center">
            <p className="text-sm text-destructive" role="alert">
              {result.error}
            </p>
          </div>
        );
      } else {
        const issueByKey = new Map(
          result.issues.map((issue) => [issue.key, issue]),
        );
        const visibleItems = filterDismissedItems(
          result.issues,
          dismissals,
          "jira",
          now,
        );
        const hiddenItems = dismissals
          .filter((dismissal) => isDismissalActive(dismissal, now))
          .map((dismissal) => {
            const issue = issueByKey.get(dismissal.externalId);
            if (!issue) {
              return null;
            }
            return {
              issue,
              kind: dismissal.kind as "hide" | "snooze",
              snoozeUntil: dismissal.snoozeUntil?.toISOString() ?? null,
            };
          })
          .filter(
            (
              item,
            ): item is {
              issue: FocusJiraIssue;
              kind: "hide" | "snooze";
              snoozeUntil: string | null;
            } => item !== null,
          );

        body = (
          <FocusCard visibleItems={visibleItems} hiddenItems={hiddenItems} />
        );
      }
    }
  } catch {
    body = (
      <div className="mt-2 rounded-2xl border border-border bg-card px-3 py-6 text-center">
        <p className="text-sm text-destructive" role="alert">
          Could not load focus items. Try again later.
        </p>
      </div>
    );
  }

  return (
    <section aria-labelledby="focus-heading">
      <h2
        id="focus-heading"
        className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        <span aria-hidden="true">⭐</span>
        Top Priority
      </h2>
      {body}
    </section>
  );
}
