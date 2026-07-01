import Link from "next/link";
import { headers } from "next/headers";
import { AuthenticatedLayout } from "@/app/components/authenticated-layout";
import {
  JiraWaitingColumnsEmptyState,
  JiraWaitingColumnsForm,
} from "@/app/components/jira-waiting-columns-form";
import {
  KimaiMappingsEmptyState,
  KimaiMappingsForm,
  KimaiMappingsJiraEmptyState,
} from "@/app/components/kimai-mappings-form";
import { getCurrentUser } from "@/lib/auth";
import { getCredential, hasCredential } from "@/lib/integration-credentials";
import {
  fetchE2eJiraProjectStatuses,
  fetchJiraProjectStatuses,
} from "@/lib/jira-project-statuses";
import {
  E2E_JIRA_MOCK_HEADER,
  fetchAssignedOpenProjects,
  getJiraSiteUrl,
  isE2eJiraMockRequest,
} from "@/lib/jira";
import { getWaitingColumns } from "@/lib/jira-waiting-columns";
import { fetchKimaiFilterOptions } from "@/lib/kimai/fetch";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import {
  E2E_KIMAI_MOCK_HEADER,
} from "@/lib/kimai/e2e-mock";
import { listMappings } from "@/lib/kimai-mappings";
import { redirect } from "next/navigation";

function fetchE2eJiraProjects(extraProjectKeys: string[]) {
  const result = fetchE2eJiraProjectStatuses(extraProjectKeys);
  if (!result.ok) {
    return result;
  }

  return {
    ok: true as const,
    projects: result.projects.map((project) => ({
      projectKey: project.projectKey,
      projectName: project.projectName,
    })),
  };
}

export default async function CustomizationSettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const requestHeaders = await headers();
  const e2eJiraMock = isE2eJiraMockRequest(
    requestHeaders.get(E2E_JIRA_MOCK_HEADER),
  );
  const e2eKimaiMockHeader = requestHeaders.get(E2E_KIMAI_MOCK_HEADER);

  const [hasJiraToken, hasKimaiToken, savedColumns, savedMappings] =
    await Promise.all([
      hasCredential(user.id, "jira"),
      hasCredential(user.id, "kimai"),
      getWaitingColumns(user.id),
      listMappings(user.id),
    ]);

  const siteUrl = getJiraSiteUrl();
  const kimaiBaseUrl = getKimaiBaseUrl();
  const label = user.displayName ?? user.email;

  const savedProjectKeys = [
    ...new Set(savedColumns.map((column) => column.projectKey)),
  ];
  const selectedKeys = new Set(
    savedColumns.map((column) => `${column.projectKey}|${column.statusName}`),
  );
  const savedMappingProjectKeys = savedMappings.map(
    (mapping) => mapping.jiraProjectKey,
  );

  let projectsContent: React.ReactNode;

  if (!hasJiraToken || !siteUrl) {
    projectsContent = (
      <JiraWaitingColumnsEmptyState hasToken={hasJiraToken && Boolean(siteUrl)} />
    );
  } else {
    const apiToken = await getCredential(user.id, "jira");
    const result =
      apiToken &&
      (e2eJiraMock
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

  let kimaiContent: React.ReactNode;

  if (!hasKimaiToken || !kimaiBaseUrl) {
    kimaiContent = (
      <KimaiMappingsEmptyState
        hasKimaiToken={hasKimaiToken}
        hasKimaiBaseUrl={Boolean(kimaiBaseUrl)}
      />
    );
  } else {
    const kimaiApiToken = await getCredential(user.id, "kimai");
    const kimaiOptions =
      kimaiApiToken &&
      (await fetchKimaiFilterOptions({
        apiToken: kimaiApiToken,
        e2eMockHeader: e2eKimaiMockHeader,
      }));

    if (!kimaiOptions || !kimaiOptions.ok) {
      kimaiContent = (
        <p className="text-sm text-destructive" role="alert">
          {kimaiOptions && !kimaiOptions.ok
            ? kimaiOptions.error
            : "Could not load Kimai projects and activities."}
        </p>
      );
    } else if (!hasJiraToken || !siteUrl) {
      kimaiContent = (
        <KimaiMappingsJiraEmptyState hasToken={hasJiraToken && Boolean(siteUrl)} />
      );
    } else {
      const jiraApiToken = await getCredential(user.id, "jira");
      const jiraProjectsResult =
        jiraApiToken &&
        (e2eJiraMock
          ? fetchE2eJiraProjects(savedMappingProjectKeys)
          : await fetchAssignedOpenProjects({
              siteUrl,
              email: user.email,
              apiToken: jiraApiToken,
            }));

      if (!jiraProjectsResult || !jiraProjectsResult.ok) {
        kimaiContent = (
          <p className="text-sm text-destructive" role="alert">
            {jiraProjectsResult && !jiraProjectsResult.ok
              ? jiraProjectsResult.error
              : "Could not load Jira projects."}
          </p>
        );
      } else if (jiraProjectsResult.projects.length === 0) {
        kimaiContent = <KimaiMappingsJiraEmptyState hasToken={true} />;
      } else {
        const jiraProjects = [...jiraProjectsResult.projects];
        for (const projectKey of savedMappingProjectKeys) {
          if (!jiraProjects.some((project) => project.projectKey === projectKey)) {
            jiraProjects.push({
              projectKey,
              projectName: projectKey,
            });
          }
        }
        jiraProjects.sort((left, right) =>
          left.projectKey.localeCompare(right.projectKey),
        );

        kimaiContent = (
          <KimaiMappingsForm
            jiraProjects={jiraProjects}
            kimaiProjects={kimaiOptions.projects}
            initialMappings={savedMappings.map((mapping) => ({
              jiraProjectKey: mapping.jiraProjectKey,
              kimaiProjectId: mapping.kimaiProjectId,
              kimaiActivityId: mapping.kimaiActivityId,
            }))}
          />
        );
      }
    }
  }

  return (
    <AuthenticatedLayout userId={user.id} userLabel={label}>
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
          Configure Jira review highlights and Kimai time-tracking defaults for
          your account.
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

      <section
        aria-labelledby="kimai-mappings-heading"
        className="rounded-[var(--radius)] border border-border bg-card p-6"
      >
        <h2
          id="kimai-mappings-heading"
          className="font-display text-lg font-semibold"
        >
          Kimai time tracking
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Map each Jira project to a default Kimai project and activity. Timer
          controls on Jira rows use these defaults; unmapped projects prompt you
          to choose project and activity when starting a timer. Mappings are saved
          per user. API tokens stay on{" "}
          <Link href="/settings/integrations" className="text-primary hover:underline">
            Integrations
          </Link>
          .
        </p>
        <div className="mt-6">{kimaiContent}</div>
      </section>
    </AuthenticatedLayout>
  );
}
