import Link from "next/link";
import { headers } from "next/headers";
import { DashboardShell } from "@/app/components/dashboard-shell";
import {
  JiraWaitingColumnsEmptyState,
  JiraWaitingColumnsForm,
} from "@/app/components/jira-waiting-columns-form";
import { getCurrentUser } from "@/lib/auth";
import { getCredential, hasCredential } from "@/lib/integration-credentials";
import {
  fetchE2eJiraProjectStatuses,
  fetchJiraProjectStatuses,
} from "@/lib/jira-project-statuses";
import {
  E2E_JIRA_MOCK_HEADER,
  getJiraSiteUrl,
  isE2eJiraMockRequest,
} from "@/lib/jira";
import { getWaitingColumns } from "@/lib/jira-waiting-columns";
import { redirect } from "next/navigation";

export default async function CustomizationSettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const hasToken = await hasCredential(user.id, "jira");
  const siteUrl = getJiraSiteUrl();
  const label = user.displayName ?? user.email;
  const savedColumns = await getWaitingColumns(user.id);
  const savedProjectKeys = [
    ...new Set(savedColumns.map((column) => column.projectKey)),
  ];
  const selectedKeys = new Set(
    savedColumns.map((column) => `${column.projectKey}|${column.statusName}`),
  );

  let projectsContent: React.ReactNode;

  if (!hasToken || !siteUrl) {
    projectsContent = (
      <JiraWaitingColumnsEmptyState hasToken={hasToken && Boolean(siteUrl)} />
    );
  } else {
    const apiToken = await getCredential(user.id, "jira");
    const requestHeaders = await headers();
    const result =
      apiToken &&
      (isE2eJiraMockRequest(requestHeaders.get(E2E_JIRA_MOCK_HEADER))
        ? fetchE2eJiraProjectStatuses(savedProjectKeys)
        : await fetchJiraProjectStatuses({
            siteUrl,
            email: user.email,
            apiToken,
            extraProjectKeys: savedProjectKeys,
          }));

    if (!result || !result.ok) {
      projectsContent = (
        <p className="text-sm text-destructive" role="alert">
          {result && !result.ok
            ? result.error
            : "Could not load Jira project statuses."}
        </p>
      );
    } else if (result.projects.length === 0) {
      projectsContent = <JiraWaitingColumnsEmptyState hasToken={true} />;
    } else {
      projectsContent = (
        <JiraWaitingColumnsForm
          projects={result.projects}
          selectedKeys={selectedKeys}
        />
      );
    }
  }

  return (
    <DashboardShell userLabel={label}>
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to dashboard
        </Link>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Customization
        </h1>
        <p className="text-sm text-muted-foreground">
          Mark Jira status columns that mean waiting for review. Stale items in
          those columns appear in Top Priority after{" "}
          {process.env.STALE_REVIEW_DAYS ?? "3"} days without updates.
        </p>
      </div>

      <section
        aria-labelledby="waiting-columns-heading"
        className="rounded-[var(--radius)] border border-border bg-card p-6"
      >
        <h2
          id="waiting-columns-heading"
          className="font-display text-lg font-semibold"
        >
          Waiting for review columns
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Projects with open issues assigned to you are listed below. Checked
          statuses are used for stale review highlights in Top Priority; other
          in-progress work uses the literal &quot;In Progress&quot; status.
          Selections are saved per user. API tokens stay on{" "}
          <Link href="/settings/integrations" className="text-primary hover:underline">
            Integrations
          </Link>
          .
        </p>
        <div className="mt-6">{projectsContent}</div>
      </section>
    </DashboardShell>
  );
}
