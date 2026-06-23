import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { RegisterForm } from "./register-form";

export default async function RegisterPage() {
  const session = await getSession();
  if (session.userId) {
    redirect("/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8 sm:px-6">
      <div className="flex w-full max-w-sm flex-col gap-6 rounded-[var(--radius)] border border-border bg-card p-6 sm:p-8">
        <div className="text-center">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Register
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">RTG Task Board</p>
        </div>
        <RegisterForm />
      </div>
    </main>
  );
}
