import { DashboardShell } from "@/app/components/dashboard-shell";

export default function SettingsLoading() {
  return (
    <DashboardShell userLabel="…">
      <div className="animate-pulse space-y-2">
        <div className="h-4 w-36 rounded bg-muted" />
        <div className="h-8 w-48 rounded bg-muted" />
        <div className="h-4 max-w-lg rounded bg-muted" />
      </div>

      <section className="rounded-[var(--radius)] border border-border bg-card p-6">
        <div className="h-6 w-56 animate-pulse rounded bg-muted" />
        <div className="mt-4 space-y-3">
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="mt-6 h-32 animate-pulse rounded bg-muted" />
        </div>
      </section>
    </DashboardShell>
  );
}
