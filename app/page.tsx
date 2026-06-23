import { logoutAction } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const label = user.displayName ?? user.email;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-3xl font-semibold tracking-tight">Task Board</h1>
      <p className="text-sm text-neutral-600">Signed in as {label}</p>
      <form action={logoutAction}>
        <button
          type="submit"
          className="rounded border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-50"
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
