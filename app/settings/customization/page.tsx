import Link from "next/link";
import { headers } from "next/headers";
import { AuthenticatedLayout } from "@/app/components/authenticated-layout";
import {
  JiraWaitingColumnsEmptyState,
  JiraWaitingColumnsForm,
} from "@/app/components/jira-waiting-columns-form";
import {
  GitLabKimaiMappingsForm,
  KimaiMappingsEmptyState,
  KimaiMappingsForm,
  KimaiMappingsGitLabEmptyState,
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
import { getGitLabBaseUrl } from "@/lib/gitlab/config";
import {
  fetchGitLabFilterOptions,
  getGitLabUser,
} from "@/lib/gitlab/client";
import {
  E2E_GITLAB_MOCK_HEADER,
  fetchE2eGitLabFilterOptions,
  getE2eGitLabUser,
  isE2eGitLabMockRequest,
} from "@/lib/gitlab/e2e-mock";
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
  const e2eGitLabMock = isE2eGitLabMockRequest(
    requestHeaders.get(E2E_GITLAB_MOCK_HEADER),
  );
  const e2eKimaiMockHeader = requestHeaders.get(E2E_KIMAI_MOCK_HEADER);

  const [
    hasJiraToken,
    hasKimaiToken,
    hasGitLabToken,
    savedColumns,
    savedJiraMappings,
    savedGitLabMappings,
  ] = await Promise.all([
    hasCredential(user.id, "jira"),
    hasCredential(user.id, "kimai"),
    hasCredential(user.id, "gitlab"),
    getWaitingColumns(user.id),
    listMappings(user.id, "jira"),
    listMappings(user.id, "gitlab"),
  ]);

  const siteUrl = getJiraSiteUrl();
  const kimaiBaseUrl = getKimaiBaseUrl();
  const gitlabBaseUrl = getGitLabBaseUrl();
  const label = user.name ?? user.email;

  const savedProjectKeys = [
    ...new Set(savedColumns.map((column) => column.projectKey)),
  ];
  const selectedKeys = new Set(
    savedColumns.map((column) => `${column.projectKey}|${column.statusName}`),
  );
  const savedJiraMappingProjectKeys = savedJiraMappings.map(
    (mapping) => mapping.sourceKey,
  );
  const savedGitLabMappingProjectPaths = savedGitLabMappings.map(
    (mapping) => mapping.sourceKey,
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

  let kimaiJiraContent: React.ReactNode;
  let kimaiGitLabContent: React.ReactNode;

  if (!hasKimaiToken || !kimaiBaseUrl) {
    const emptyState = (
      <KimaiMappingsEmptyState
        hasKimaiToken={hasKimaiToken}
        hasKimaiBaseUrl={Boolean(kimaiBaseUrl)}
      />
    );
    kimaiJiraContent = emptyState;
    kimaiGitLabContent = emptyState;
  } else {
    const kimaiApiToken = await getCredential(user.id, "kimai");
    const kimaiOptions =
      kimaiApiToken &&
      (await fetchKimaiFilterOptions({
        apiToken: kimaiApiToken,
        e2eMockHeader: e2eKimaiMockHeader,
      }));

    if (!kimaiOptions || !kimaiOptions.ok) {
      const errorContent = (
        <p className="text-sm text-destructive" role="alert">
          {kimaiOptions && !kimaiOptions.ok
            ? kimaiOptions.error
            : "Could not load Kimai projects and activities."}
        </p>
      );
      kimaiJiraContent = errorContent;
      kimaiGitLabContent = errorContent;
    } else {
      if (!hasJiraToken || !siteUrl) {
        kimaiJiraContent = (
          <KimaiMappingsJiraEmptyState hasToken={hasJiraToken && Boolean(siteUrl)} />
        );
      } else {
        const jiraApiToken = await getCredential(user.id, "jira");
        const jiraProjectsResult =
          jiraApiToken &&
          (e2eJiraMock
            ? fetchE2eJiraProjects(savedJiraMappingProjectKeys)
            : await fetchAssignedOpenProjects({
                siteUrl,
                email: user.email,
                apiToken: jiraApiToken,
              }));

        if (!jiraProjectsResult || !jiraProjectsResult.ok) {
          kimaiJiraContent = (
            <p className="text-sm text-destructive" role="alert">
              {jiraProjectsResult && !jiraProjectsResult.ok
                ? jiraProjectsResult.error
                : "Could not load Jira projects."}
            </p>
          );
        } else if (jiraProjectsResult.projects.length === 0) {
          kimaiJiraContent = <KimaiMappingsJiraEmptyState hasToken={true} />;
        } else {
          const jiraProjects = [...jiraProjectsResult.projects];
          for (const projectKey of savedJiraMappingProjectKeys) {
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

          kimaiJiraContent = (
            <KimaiMappingsForm
              jiraProjects={jiraProjects}
              kimaiProjects={kimaiOptions.projects}
              initialMappings={savedJiraMappings.map((mapping) => ({
                jiraProjectKey: mapping.sourceKey,
                kimaiProjectId: mapping.kimaiProjectId,
                kimaiActivityId: mapping.kimaiActivityId,
              }))}
            />
          );
        }
      }

      if (!hasGitLabToken || !gitlabBaseUrl) {
        kimaiGitLabContent = (
          <KimaiMappingsGitLabEmptyState
            hasToken={hasGitLabToken && Boolean(gitlabBaseUrl)}
            hasBaseUrl={Boolean(gitlabBaseUrl)}
          />
        );
      } else {
        const gitlabApiToken = await getCredential(user.id, "gitlab");
        const gitlabUserResult = gitlabApiToken
          ? e2eGitLabMock
            ? getE2eGitLabUser()
            : await getGitLabUser({ apiToken: gitlabApiToken })
          : null;

        if (!gitlabUserResult || !gitlabUserResult.ok) {
          kimaiGitLabContent = (
            <p className="text-sm text-destructive" role="alert">
              {gitlabUserResult && !gitlabUserResult.ok
                ? gitlabUserResult.error
                : "Could not load GitLab account."}
            </p>
          );
        } else {
          const gitlabFilterResult = e2eGitLabMock
            ? fetchE2eGitLabFilterOptions(gitlabBaseUrl)
            : await fetchGitLabFilterOptions({
                apiToken: gitlabApiToken!,
                userId: gitlabUserResult.user.id,
              });

          if (!gitlabFilterResult.ok) {
            kimaiGitLabContent = (
              <p className="text-sm text-destructive" role="alert">
                {gitlabFilterResult.error}
              </p>
            );
          } else if (gitlabFilterResult.projectPaths.length === 0) {
            kimaiGitLabContent = <KimaiMappingsGitLabEmptyState hasToken={true} hasBaseUrl={true} />;
          } else {
            const gitlabProjectPaths = [...gitlabFilterResult.projectPaths];
            for (const projectPath of savedGitLabMappingProjectPaths) {
              if (!gitlabProjectPaths.includes(projectPath)) {
                gitlabProjectPaths.push(projectPath);
              }
            }
            gitlabProjectPaths.sort((left, right) => left.localeCompare(right));

            kimaiGitLabContent = (
              <GitLabKimaiMappingsForm
                gitlabProjectPaths={gitlabProjectPaths}
                kimaiProjects={kimaiOptions.projects}
                initialMappings={savedGitLabMappings.map((mapping) => ({
                  gitlabProjectPath: mapping.sourceKey,
                  kimaiProjectId: mapping.kimaiProjectId,
                  kimaiActivityId: mapping.kimaiActivityId,
                }))}
              />
            );
          }
        }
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
        aria-labelledby="kimai-jira-mappings-heading"
        className="rounded-[var(--radius)] border border-border bg-card p-6"
      >
        <h2
          id="kimai-jira-mappings-heading"
          className="font-display text-lg font-semibold"
        >
          Kimai — Jira project mappings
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
        <div className="mt-6">{kimaiJiraContent}</div>
      </section>

      <section
        aria-labelledby="kimai-gitlab-mappings-heading"
        className="rounded-[var(--radius)] border border-border bg-card p-6"
      >
        <h2
          id="kimai-gitlab-mappings-heading"
          className="font-display text-lg font-semibold"
        >
          Kimai — GitLab project mappings
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Map each GitLab project path to a default Kimai project and activity.
          Timer controls on GitLab merge request rows use these defaults; unmapped
          projects prompt you to choose project and activity when starting a timer.
          Mappings are saved per user. API tokens stay on{" "}
          <Link href="/settings/integrations" className="text-primary hover:underline">
            Integrations
          </Link>
          .
        </p>
        <div className="mt-6">{kimaiGitLabContent}</div>
      </section>
    </AuthenticatedLayout>
  );
}
