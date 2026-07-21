import Link from "next/link";

type IntegrationAuthErrorProps = {
  className?: string;
};

/** Section-level auth error: destructive text + link to Integrations. */
export function IntegrationAuthError({
  className = "px-4 py-6 text-sm text-destructive",
}: IntegrationAuthErrorProps) {
  return (
    <p className={className} role="alert">
      Token expired or revoked.{" "}
      <Link
        href="/settings/integrations"
        className="font-medium text-primary hover:underline"
      >
        Update it in Integrations
      </Link>
      .
    </p>
  );
}
