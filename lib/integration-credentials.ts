import { prisma } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/encryption";

export type IntegrationProvider = "jira" | "kimai" | "gitlab";

export async function hasCredential(
  userId: string,
  provider: IntegrationProvider,
): Promise<boolean> {
  const row = await prisma.integrationCredential.findUnique({
    where: { userId_provider: { userId, provider } },
    select: { id: true },
  });
  return row !== null;
}

export async function getCredential(
  userId: string,
  provider: IntegrationProvider,
): Promise<string | null> {
  const row = await prisma.integrationCredential.findUnique({
    where: { userId_provider: { userId, provider } },
    select: { encryptedToken: true },
  });

  if (!row) {
    return null;
  }

  return decrypt(row.encryptedToken);
}

export async function upsertCredential(
  userId: string,
  provider: IntegrationProvider,
  plainToken: string,
): Promise<void> {
  const encryptedToken = encrypt(plainToken.trim());

  await prisma.integrationCredential.upsert({
    where: { userId_provider: { userId, provider } },
    create: { userId, provider, encryptedToken },
    update: { encryptedToken },
  });
}

export async function deleteCredential(
  userId: string,
  provider: IntegrationProvider,
): Promise<void> {
  await prisma.integrationCredential.deleteMany({
    where: { userId, provider },
  });
}
