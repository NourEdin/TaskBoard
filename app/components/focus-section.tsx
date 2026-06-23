export function FocusSection() {
  return (
    <section aria-labelledby="focus-heading">
      <h2
        id="focus-heading"
        className="font-display text-xl font-semibold tracking-tight sm:text-2xl"
      >
        Focus
      </h2>
      <div className="mt-4 rounded-2xl border border-border bg-card px-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">
          Focus items will appear here
        </p>
      </div>
    </section>
  );
}
