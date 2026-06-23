import { DashboardShell } from "@/app/components/dashboard-shell";
import { FocusSection } from "@/app/components/focus-section";
import { InboxSection } from "@/app/components/inbox-section";
import { JiraSection } from "@/app/components/jira-section";
import { TodoList } from "@/app/components/todo-list";
import { getCurrentUser } from "@/lib/auth";
import { listTodos } from "@/lib/todos";
import { redirect } from "next/navigation";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const todos = await listTodos(user.id);
  const label = user.displayName ?? user.email;

  return (
    <DashboardShell
      userLabel={label}
      focus={<FocusSection />}
      inbox={
        <InboxSection>
          <TodoList todos={todos} />
        </InboxSection>
      }
      jira={<JiraSection userId={user.id} userEmail={user.email} />}
    />
  );
}
