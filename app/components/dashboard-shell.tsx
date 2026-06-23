import { logoutAction } from "@/app/actions/auth";
import Image from "next/image";

type DashboardShellProps = {
  userLabel: string;
  focus: React.ReactNode;
  inbox: React.ReactNode;
};

export function DashboardShell({ userLabel, focus, inbox }: DashboardShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src="/rtg-logo.png"
              alt="RTG logo"
              width={1920}
              height={674}
              className="h-8 w-auto shrink-0 object-contain"
              priority
            />
            <span className="truncate font-display text-lg font-semibold tracking-tight sm:text-xl">
              Task Board
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <span
              className="max-w-[8rem] truncate text-sm text-muted-foreground sm:max-w-none"
              title={`Signed in as ${userLabel}`}
            >
              <span className="hidden sm:inline">Signed in as </span>
              {userLabel}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6">
        {focus}
        {inbox}
      </main>
    </div>
  );
}
