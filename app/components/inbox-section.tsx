type InboxSectionProps = {
  children: React.ReactNode;
};

export function InboxSection({ children }: InboxSectionProps) {
  return (
    <section aria-labelledby="inbox-heading">
      <h2
        id="inbox-heading"
        className="font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        Inbox
      </h2>
      <div className="mt-4 overflow-hidden rounded-[var(--radius)] border border-border bg-card">
        {children}
      </div>
    </section>
  );
}
