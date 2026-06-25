import { DashboardShell } from "@/app/components/dashboard-shell";

export default function HomeLoading() {
  return (
    <DashboardShell userLabel="…">
      <div className="space-y-8">
        <section className="space-y-3">
          <div className="h-7 w-40 animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded-[var(--radius)] border border-border bg-card" />
        </section>
        <section className="space-y-3">
          <div className="h-7 w-32 animate-pulse rounded bg-muted" />
          <div className="h-40 animate-pulse rounded-[var(--radius)] border border-border bg-card" />
        </section>
        <section className="space-y-3">
          <div className="h-7 w-28 animate-pulse rounded bg-muted" />
          <div className="h-48 animate-pulse rounded-[var(--radius)] border border-border bg-card" />
        </section>
      </div>
    </DashboardShell>
  );
}
