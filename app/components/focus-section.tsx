export function FocusSection() {
  return (
    <section aria-labelledby="focus-heading">
      <h2
        id="focus-heading"
        className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        <span aria-hidden="true">⭐</span>
        Top Priority
      </h2>
      <div className="mt-4 rounded-2xl border border-border bg-card px-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">
          Top priority items will appear here
        </p>
      </div>
    </section>
  );
}
