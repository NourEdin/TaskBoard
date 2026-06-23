import { logoutAction } from "@/app/actions/auth";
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
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Task Board
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Signed in as {label}
            </p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] border border-border bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-colors hover:bg-muted"
            >
              Sign out
            </button>
          </form>
        </header>

        <section className="overflow-hidden rounded-[var(--radius)] border border-border bg-card">
          <TodoList todos={todos} />
        </section>
      </div>
    </main>
  );
}
