import { ActiveTimerBanner } from "@/app/components/active-timer-banner";
import { ActiveTimerStopButton } from "@/app/components/active-timer-stop-button";
import { ProfileDropdown } from "@/app/components/profile-dropdown";
import Image from "next/image";

type DashboardShellProps = {
  userLabel: string;
  focus?: React.ReactNode;
  inbox?: React.ReactNode;
  jira?: React.ReactNode;
  kimai?: React.ReactNode;
  gitlab?: React.ReactNode;
  children?: React.ReactNode;
};

export function DashboardShell({
  userLabel,
  focus,
  inbox,
  jira,
  kimai,
  gitlab,
  children,
}: DashboardShellProps) {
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
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <ActiveTimerStopButton />
            <ProfileDropdown userLabel={userLabel} />
          </div>
        </div>
        <ActiveTimerBanner />
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6">
        {children ?? (
          <>
            {focus}
            {inbox}
            {jira}
            {kimai}
            {gitlab}
          </>
        )}
      </main>
    </div>
  );
}
