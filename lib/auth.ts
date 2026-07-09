import { auth } from "@/auth";
import { prisma } from "@/lib/db";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}

export function isValidPassword(password: string): boolean {
  return password.length >= 8;
}

export function defaultDisplayName(email: string, displayName?: string): string {
  const trimmed = displayName?.trim();
  if (trimmed) {
    return trimmed;
  }
  return email.split("@")[0] ?? email;
}

export async function getCurrentUser() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
    },
  });

  if (!user) {
    return null;
  }

  return user;
}
