import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "./login-form";
import { GoogleSignInButton } from "./google-sign-in-button";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.id) {
    redirect("/");
  }

  const googleEnabled =
    Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) ||
    (process.env.NODE_ENV !== "production" &&
      process.env.AUTH_E2E_GOOGLE_MOCK === "1");

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8 sm:px-6">
      <div className="flex w-full max-w-sm flex-col gap-6 rounded-[var(--radius)] border border-border bg-card p-6 sm:p-8">
        <div className="text-center">
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Sign in
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">RTG Task Board</p>
        </div>
        <LoginForm />
        {googleEnabled ? (
          <>
            <div
              className="relative flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground"
              aria-hidden="true"
            >
              <span className="h-px flex-1 bg-border" />
              <span>or continue with</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <GoogleSignInButton />
          </>
        ) : null}
      </div>
    </main>
  );
}
