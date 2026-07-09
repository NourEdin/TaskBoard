import { prisma } from "@/lib/db";
import {
  defaultNameFromProfile,
  isEmailVerified,
  normalizeEmail,
} from "@/lib/auth-email";

export {
  allowGoogleSignIn,
  defaultNameFromProfile,
  isEmailVerified,
  normalizeEmail,
} from "@/lib/auth-email";

export type GoogleProfileInput = {
  email?: string | null;
  emailVerified?: boolean | Date | null;
  name?: string | null;
  image?: string | null;
  googleSub: string;
};

export type LinkResolution =
  | { ok: true; userId: string; created: boolean; linked: boolean }
  | { ok: false; reason: "missing_email" | "unverified_email" };

/**
 * Resolve a user for a Google OAuth profile.
 *
 * Unit-test mirror of Prisma-adapter linking with
 * `allowDangerousEmailAccountLinking: true`. The live verified-email gate is
 * `allowGoogleSignIn` in the Auth.js `signIn` callback; the adapter then:
 *  - Reuses the linked user when an `Account` already exists for this Google sub.
 *  - Links onto an existing user with the same normalized email.
 *  - Otherwise creates a new Google-only user (no `passwordHash`).
 */
export async function resolveUserForGoogleProfile(
  input: GoogleProfileInput,
): Promise<LinkResolution> {
  const email = normalizeEmail(input.email);
  if (!email) return { ok: false, reason: "missing_email" };
  if (!isEmailVerified(input.emailVerified)) {
    return { ok: false, reason: "unverified_email" };
  }

  const existingAccount = await prisma.account.findUnique({
    where: {
      provider_providerAccountId: {
        provider: "google",
        providerAccountId: input.googleSub,
      },
    },
    select: { userId: true },
  });

  if (existingAccount) {
    return { ok: true, userId: existingAccount.userId, created: false, linked: false };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    return { ok: true, userId: existingUser.id, created: false, linked: true };
  }

  const created = await prisma.user.create({
    data: {
      email,
      name: defaultNameFromProfile(email, input.name ?? null),
      image: input.image ?? null,
      emailVerified: new Date(),
    },
    select: { id: true },
  });

  return { ok: true, userId: created.id, created: true, linked: false };
}
