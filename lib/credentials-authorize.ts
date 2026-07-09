import { prisma } from "@/lib/db";
import { normalizeEmail } from "@/lib/auth-linking";
import { verifyPassword } from "@/lib/password";

export type CredentialsInput = {
  email?: unknown;
  password?: unknown;
} | undefined | null;

export type AuthorizedUser = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
};

/**
 * Verify email/password credentials against the users table.
 * Returns the user on success; returns `null` on any failure so Auth.js does
 * not leak which condition failed (missing user vs bad password vs Google-only
 * account).
 */
export async function authorizeCredentials(
  credentials: CredentialsInput,
): Promise<AuthorizedUser | null> {
  const email = normalizeEmail(
    typeof credentials?.email === "string" ? credentials.email : null,
  );
  const password =
    typeof credentials?.password === "string" ? credentials.password : "";

  if (!email || !password) return null;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) return null;

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
  };
}
