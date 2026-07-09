import Link from "next/link";
import { AuthenticatedLayout } from "@/app/components/authenticated-layout";
import { GitLabIntegrationsForm } from "@/app/components/gitlab-integrations-form";
import { JiraIntegrationsForm } from "@/app/components/jira-integrations-form";
import { KimaiIntegrationsForm } from "@/app/components/kimai-integrations-form";
import { getCurrentUser } from "@/lib/auth";
import { getGitLabBaseUrl } from "@/lib/gitlab/config";
import { hasCredential } from "@/lib/integration-credentials";
import { getJiraSiteUrl } from "@/lib/jira";
import { getKimaiBaseUrl } from "@/lib/kimai/config";
import { redirect } from "next/navigation";

export default async function IntegrationsSettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [hasJiraToken, hasKimaiToken, hasGitLabToken] = await Promise.all([
    hasCredential(user.id, "jira"),
    hasCredential(user.id, "kimai"),
    hasCredential(user.id, "gitlab"),
  ]);
  const siteUrl = getJiraSiteUrl();
  const kimaiBaseUrl = getKimaiBaseUrl();
  const gitlabBaseUrl = getGitLabBaseUrl();
  const label = user.name ?? user.email;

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
          Integrations
        </h1>
        <p className="text-sm text-muted-foreground">
          Connect external tools with per-user API tokens.
        </p>
      </div>

      <section
        aria-labelledby="jira-integration-heading"
        className="rounded-[var(--radius)] border border-border bg-card p-6"
      >
        <h2
          id="jira-integration-heading"
          className="font-display text-lg font-semibold"
        >
          Jira
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as <span className="text-foreground">{user.email}</span> —
          this email is used for Jira authentication.
        </p>
        <div className="mt-6">
          <JiraIntegrationsForm hasToken={hasJiraToken} siteUrl={siteUrl} />
        </div>
      </section>

      <section
        aria-labelledby="kimai-integration-heading"
        className="rounded-[var(--radius)] border border-border bg-card p-6"
      >
        <h2
          id="kimai-integration-heading"
          className="font-display text-lg font-semibold"
        >
          Kimai
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect your Kimai account to start and stop time tracking from the
          dashboard.
        </p>
        <div className="mt-6">
          <KimaiIntegrationsForm
            hasToken={hasKimaiToken}
            baseUrl={kimaiBaseUrl}
          />
        </div>
      </section>

      <section
        aria-labelledby="gitlab-integration-heading"
        className="rounded-[var(--radius)] border border-border bg-card p-6"
      >
        <h2
          id="gitlab-integration-heading"
          className="font-display text-lg font-semibold"
        >
          GitLab
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect your GitLab account to see merge requests that need your
          review or are awaiting review.
        </p>
        <div className="mt-6">
          <GitLabIntegrationsForm
            hasToken={hasGitLabToken}
            baseUrl={gitlabBaseUrl}
          />
        </div>
      </section>
    </AuthenticatedLayout>
  );
}
