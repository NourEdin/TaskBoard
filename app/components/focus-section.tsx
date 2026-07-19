import Link from "next/link";
import { headers } from "next/headers";
import { FocusCard } from "@/app/components/focus-card";
import {
  getFocusExternalId,
  getStaleReviewDays,
  toFocusGitLabItem,
  toFocusJiraItem,
  type FocusItem,
} from "@/lib/focus";
import {
  filterDismissedFocusItems,
  getDismissals,
  isDismissalActive,
} from "@/lib/focus-dismissals";
import { getGitLabBaseUrl } from "@/lib/gitlab/config";
import { getGitLabUser } from "@/lib/gitlab/client";
import {
  E2E_GITLAB_MOCK_HEADER,
  fetchE2eFocusGitLabFixture,
  isE2eGitLabMockRequest,
} from "@/lib/gitlab/e2e-mock";
import { fetchFocusGitLabMergeRequests } from "@/lib/gitlab/focus";
import {
  E2E_JIRA_MOCK_HEADER,
  fetchE2eFocusFixture,
  fetchFocusJiraIssues,
  getJiraSiteUrl,
  isE2eJiraMockRequest,
} from "@/lib/jira";
import { getWaitingColumns } from "@/lib/jira-waiting-columns";
import { getCredential } from "@/lib/integration-credentials";

type FocusSectionProps = {
  userId: string;
  userEmail: string;
};

type HiddenFocusItem = {
  item: FocusItem;
  kind: "hide" | "snooze";
  snoozeUntil: string | null;
};

function buildHiddenItems(
  focusItems: FocusItem[],
  dismissals: Awaited<ReturnType<typeof getDismissals>>,
  now: Date,
): HiddenFocusItem[] {
  const itemByKey = new Map(
    focusItems.map((item) => [`${item.source}:${getFocusExternalId(item)}`, item]),
  );

  return dismissals
    .filter((dismissal) => isDismissalActive(dismissal, now))
    .map((dismissal) => {
      const item = itemByKey.get(`${dismissal.source}:${dismissal.externalId}`);
      if (!item) {
        return null;
      }
      return {
        item,
        kind: dismissal.kind as "hide" | "snooze",
        snoozeUntil: dismissal.snoozeUntil?.toISOString() ?? null,
      };
    })
    .filter((entry): entry is HiddenFocusItem => entry !== null);
}

export async function FocusSection({ userId, userEmail }: FocusSectionProps) {
  let body: React.ReactNode;

  try {
    const [jiraToken, gitlabToken, waitingColumns, dismissals] =
      await Promise.all([
        getCredential(userId, "jira"),
        getCredential(userId, "gitlab"),
        getWaitingColumns(userId),
        getDismissals(userId),
      ]);
    const siteUrl = getJiraSiteUrl();
    const gitlabBaseUrl = getGitLabBaseUrl();
    const now = new Date();
    const requestHeaders = await headers();
    const e2eJiraMock = isE2eJiraMockRequest(
      requestHeaders.get(E2E_JIRA_MOCK_HEADER),
    );
    const e2eGitLabMock = isE2eGitLabMockRequest(
      requestHeaders.get(E2E_GITLAB_MOCK_HEADER),
    );
    const waitingColumnSelections = waitingColumns.map((column) => ({
      projectKey: column.projectKey,
      statusName: column.statusName,
    }));

    if (!jiraToken && !gitlabToken) {
      body = (
        <div className="mt-2 rounded-2xl border border-border bg-card px-3 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            Connect Jira and GitLab to see your top priority work.{" "}
            <Link
              href="/settings/integrations"
              className="font-medium text-primary hover:underline"
            >
              Add your API tokens
            </Link>
            .
          </p>
        </div>
      );
    } else {
      let jiraError: string | null = null;
      let gitlabError: string | null = null;
      const focusItems: FocusItem[] = [];

      if (jiraToken) {
        if (!siteUrl) {
          jiraError =
            "Jira is not configured. Ask your administrator to set JIRA_SITE_URL.";
        } else {
          const jiraResult = e2eJiraMock
            ? fetchE2eFocusFixture(
                siteUrl,
                waitingColumnSelections,
                getStaleReviewDays(),
              )
            : await fetchFocusJiraIssues({
                siteUrl,
                email: userEmail,
                apiToken: jiraToken,
                waitingColumns: waitingColumnSelections,
              });

          if (!jiraResult.ok) {
            jiraError = jiraResult.error;
          } else {
            focusItems.push(...jiraResult.issues.map(toFocusJiraItem));
          }
        }
      }

      if (gitlabToken) {
        if (!gitlabBaseUrl) {
          gitlabError =
            "GitLab is not configured. Ask your administrator to set GITLAB_BASE_URL.";
        } else if (e2eGitLabMock) {
          const gitlabResult = fetchE2eFocusGitLabFixture(
            gitlabBaseUrl,
            getStaleReviewDays(),
          );
          if (gitlabResult.ok) {
            focusItems.push(
              ...gitlabResult.mergeRequests.map(toFocusGitLabItem),
            );
          } else {
            gitlabError = gitlabResult.error;
          }
        } else {
          const userResult = await getGitLabUser({ apiToken: gitlabToken });
          if (!userResult.ok) {
            gitlabError = userResult.error;
          } else {
            const gitlabResult = await fetchFocusGitLabMergeRequests({
              apiToken: gitlabToken,
              userId: userResult.user.id,
              staleDays: getStaleReviewDays(),
            });
            if (!gitlabResult.ok) {
              gitlabError = gitlabResult.error;
            } else {
              focusItems.push(
                ...gitlabResult.mergeRequests.map(toFocusGitLabItem),
              );
            }
          }
        }
      }

      const visibleItems = filterDismissedFocusItems(focusItems, dismissals, now);
      const hiddenItems = buildHiddenItems(focusItems, dismissals, now);

      body = (
        <FocusCard
          visibleItems={visibleItems}
          hiddenItems={hiddenItems}
          jiraError={jiraError}
          gitlabError={gitlabError}
          showJiraConnectCopy={!jiraToken}
          showGitLabConnectCopy={!gitlabToken}
        />
      );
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
