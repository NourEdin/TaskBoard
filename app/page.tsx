import { AuthenticatedLayout } from "@/app/components/authenticated-layout";
import { FocusSection } from "@/app/components/focus-section";
import { InboxSection } from "@/app/components/inbox-section";
import { GitLabSection } from "@/app/components/gitlab-section";
import { JiraSection } from "@/app/components/jira-section";
import { KimaiSection } from "@/app/components/kimai-section";
import { TodoList } from "@/app/components/todo-list";
import { getCurrentUser } from "@/lib/auth";
import { loadKimaiTimerBootstrap } from "@/lib/kimai/timer-bootstrap";
import { listTodos } from "@/lib/todos";
import { redirect } from "next/navigation";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const [todos, timerBootstrap] = await Promise.all([
    listTodos(user.id),
    loadKimaiTimerBootstrap(user.id),
  ]);
  const label = user.name ?? user.email;

  return (
    <AuthenticatedLayout
      userId={user.id}
      userLabel={label}
      timerBootstrap={timerBootstrap}
      focus={<FocusSection userId={user.id} userEmail={user.email} />}
      inbox={
        <InboxSection>
          <TodoList todos={todos} />
        </InboxSection>
      }
      jira={
        <JiraSection
          userId={user.id}
          userEmail={user.email}
          searchParams={params}
        />
      }
      kimai={
        <KimaiSection userId={user.id} searchParams={params} />
      }
      gitlab={
        <GitLabSection userId={user.id} searchParams={params} />
      }
    />
  );
}
