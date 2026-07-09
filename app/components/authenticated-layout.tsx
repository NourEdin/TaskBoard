import { DashboardShell } from "@/app/components/dashboard-shell";
import { KimaiTimerProvider } from "@/app/components/kimai-timer-provider";
import {
  loadKimaiTimerBootstrap,
  type KimaiTimerBootstrap,
} from "@/lib/kimai/timer-bootstrap";

type AuthenticatedLayoutProps = {
  userId: string;
  userLabel: string;
  timerBootstrap?: KimaiTimerBootstrap;
  focus?: React.ReactNode;
  inbox?: React.ReactNode;
  jira?: React.ReactNode;
  kimai?: React.ReactNode;
  gitlab?: React.ReactNode;
  children?: React.ReactNode;
};

export async function AuthenticatedLayout({
  userId,
  userLabel,
  timerBootstrap,
  focus,
  inbox,
  jira,
  kimai,
  gitlab,
  children,
}: AuthenticatedLayoutProps) {
  const { hasKimaiToken, activeTimer, kimaiProjects } =
    timerBootstrap ?? (await loadKimaiTimerBootstrap(userId));

  return (
    <KimaiTimerProvider
      hasKimaiToken={hasKimaiToken}
      activeTimer={activeTimer}
      kimaiProjects={kimaiProjects}
    >
      <DashboardShell
        userLabel={userLabel}
        focus={focus}
        inbox={inbox}
        jira={jira}
        kimai={kimai}
        gitlab={gitlab}
      >
        {children}
      </DashboardShell>
    </KimaiTimerProvider>
  );
}
