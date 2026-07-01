import { prisma } from "@/lib/db";
import type { TimerTaskRef } from "@/lib/kimai/types";

export type KimaiProjectMappingRecord = {
  id: string;
  userId: string;
  jiraProjectKey: string;
  kimaiProjectId: number;
  kimaiActivityId: number;
  createdAt: Date;
  updatedAt: Date;
};

export type KimaiMappingSelection = {
  jiraProjectKey: string;
  kimaiProjectId: number;
  kimaiActivityId: number;
};

export async function getMapping(
  userId: string,
  jiraProjectKey: string,
): Promise<KimaiProjectMappingRecord | null> {
  return prisma.kimaiProjectMapping.findUnique({
    where: {
      userId_jiraProjectKey: { userId, jiraProjectKey },
    },
  });
}

export async function listMappings(
  userId: string,
): Promise<KimaiProjectMappingRecord[]> {
  return prisma.kimaiProjectMapping.findMany({
    where: { userId },
    orderBy: { jiraProjectKey: "asc" },
  });
}

export async function upsertMapping(
  userId: string,
  jiraProjectKey: string,
  kimaiProjectId: number,
  kimaiActivityId: number,
): Promise<KimaiProjectMappingRecord> {
  return prisma.kimaiProjectMapping.upsert({
    where: {
      userId_jiraProjectKey: { userId, jiraProjectKey },
    },
    create: {
      userId,
      jiraProjectKey,
      kimaiProjectId,
      kimaiActivityId,
    },
    update: {
      kimaiProjectId,
      kimaiActivityId,
    },
  });
}

export async function deleteMapping(
  userId: string,
  jiraProjectKey: string,
): Promise<void> {
  await prisma.kimaiProjectMapping.deleteMany({
    where: { userId, jiraProjectKey },
  });
}

export async function replaceMappings(
  userId: string,
  selections: KimaiMappingSelection[],
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.kimaiProjectMapping.deleteMany({ where: { userId } });
    if (selections.length > 0) {
      await tx.kimaiProjectMapping.createMany({
        data: selections.map((selection) => ({
          userId,
          jiraProjectKey: selection.jiraProjectKey,
          kimaiProjectId: selection.kimaiProjectId,
          kimaiActivityId: selection.kimaiActivityId,
        })),
      });
    }
  });
}

export async function resolveKimaiTarget(
  userId: string,
  task: TimerTaskRef,
): Promise<KimaiProjectMappingRecord | null> {
  if (task.source === "manual") {
    return null;
  }

  if (!task.jiraProjectKey) {
    return null;
  }

  return getMapping(userId, task.jiraProjectKey);
}
