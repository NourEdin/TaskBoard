import { googleSignInAction } from "@/app/actions/auth";

export function GoogleSignInButton() {
  return (
    <form action={googleSignInAction} className="w-full">
      <button
        type="submit"
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius)] border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
      >
        <GoogleGlyph />
        <span>Sign in with Google</span>
      </button>
    </form>
  );
}

function GoogleGlyph() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      className="shrink-0"
    >
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.4-1.66 4.1-5.5 4.1-3.3 0-6-2.73-6-6.1S8.7 6 12 6c1.88 0 3.14.8 3.86 1.48l2.63-2.54C16.9 3.46 14.66 2.5 12 2.5 6.98 2.5 2.9 6.58 2.9 11.6S6.98 20.7 12 20.7c6.94 0 9.6-4.86 9.6-7.36 0-.5-.05-.87-.12-1.24z"
      />
      <path
        fill="#4285F4"
        d="M21.48 12.1H12V14h5.5c-.22 1.28-1.36 3.72-5.5 3.72V21c5.66 0 9.6-3.96 9.6-9.02 0-.6-.07-1.02-.12-1.88z"
      />
      <path
        fill="#FBBC05"
        d="M5.4 14.06A5.98 5.98 0 0 1 6 11.6c0-.9.22-1.75.6-2.5L3.2 6.4A9.6 9.6 0 0 0 2.4 11.6c0 1.86.44 3.6 1.2 5.16z"
      />
      <path
        fill="#34A853"
        d="M12 6c1.88 0 3.14.8 3.86 1.48l2.63-2.54C16.9 3.46 14.66 2.5 12 2.5c-3.66 0-6.82 2.1-8.4 5.16l3.4 2.44C7.66 7.76 9.66 6 12 6z"
      />
    </svg>
  );
}
