/**
 * Pure email helpers for Auth.js (edge-safe — no Prisma / Node-only imports).
 * Used by `auth.config.ts` middleware bundle and by `lib/auth-linking.ts`.
 */

export function normalizeEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const trimmed = email.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : null;
}

export function isEmailVerified(value: boolean | Date | null | undefined): boolean {
  if (value === true) return true;
  if (value instanceof Date) return true;
  return false;
}

export function defaultNameFromProfile(
  email: string,
  name?: string | null,
): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  const localPart = email.split("@")[0];
  return localPart && localPart.length > 0 ? localPart : email;
}

/**
 * Live gate for Google OAuth in the Auth.js `signIn` callback.
 * Google returns `email_verified`; reject missing/unverified emails before
 * `allowDangerousEmailAccountLinking` can attach an Account to an existing User.
 */
export function allowGoogleSignIn(profile: {
  email?: string | null;
  email_verified?: boolean | null;
} | null | undefined): boolean {
  if (!normalizeEmail(profile?.email)) return false;
  return isEmailVerified(profile?.email_verified);
}
