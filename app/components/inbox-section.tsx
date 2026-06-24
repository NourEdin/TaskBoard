type InboxSectionProps = {
  children: React.ReactNode;
};

export function InboxSection({ children }: InboxSectionProps) {
  return (
    <section aria-labelledby="inbox-heading">
      <h2
        id="inbox-heading"
        className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        <span aria-hidden="true">📋</span>
        My Checklist
      </h2>
      <div className="mt-4 overflow-hidden rounded-[var(--radius)] border border-border bg-card">
        {children}
      </div>
    </section>
  );
}
