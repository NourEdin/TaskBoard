import Link from "next/link";
import { DashboardShell } from "@/app/components/dashboard-shell";
import { JiraIntegrationsForm } from "@/app/components/jira-integrations-form";
import { getCurrentUser } from "@/lib/auth";
import { hasCredential } from "@/lib/integration-credentials";
import { getJiraSiteUrl } from "@/lib/jira";
import { redirect } from "next/navigation";

export default async function IntegrationsSettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const hasToken = await hasCredential(user.id, "jira");
  const siteUrl = getJiraSiteUrl();
  const label = user.displayName ?? user.email;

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
          <JiraIntegrationsForm hasToken={hasToken} siteUrl={siteUrl} />
        </div>
      </section>
    </DashboardShell>
  );
}
