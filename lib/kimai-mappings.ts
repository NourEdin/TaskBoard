import { prisma } from "@/lib/db";
import type { TimerTaskRef } from "@/lib/kimai/types";

export type KimaiSource = "jira" | "gitlab";

export type KimaiSourceMappingRecord = {
  id: string;
  userId: string;
  source: string;
  sourceKey: string;
  kimaiProjectId: number;
  kimaiActivityId: number;
  createdAt: Date;
  updatedAt: Date;
};

export type KimaiMappingSelection = {
  source: KimaiSource;
  sourceKey: string;
  kimaiProjectId: number;
  kimaiActivityId: number;
};

export async function getMapping(
  userId: string,
  source: KimaiSource,
  sourceKey: string,
): Promise<KimaiSourceMappingRecord | null> {
  return prisma.kimaiSourceMapping.findUnique({
    where: {
      userId_source_sourceKey: { userId, source, sourceKey },
    },
  });
}

export async function listMappings(
  userId: string,
  source?: KimaiSource,
): Promise<KimaiSourceMappingRecord[]> {
  return prisma.kimaiSourceMapping.findMany({
    where: source ? { userId, source } : { userId },
    orderBy: [{ source: "asc" }, { sourceKey: "asc" }],
  });
}

export async function upsertMapping(
  userId: string,
  source: KimaiSource,
  sourceKey: string,
  kimaiProjectId: number,
  kimaiActivityId: number,
): Promise<KimaiSourceMappingRecord> {
  return prisma.kimaiSourceMapping.upsert({
    where: {
      userId_source_sourceKey: { userId, source, sourceKey },
    },
    create: {
      userId,
      source,
      sourceKey,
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
  source: KimaiSource,
  sourceKey: string,
): Promise<void> {
  await prisma.kimaiSourceMapping.deleteMany({
    where: { userId, source, sourceKey },
  });
}

export async function replaceMappings(
  userId: string,
  source: KimaiSource,
  selections: KimaiMappingSelection[],
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.kimaiSourceMapping.deleteMany({ where: { userId, source } });
    if (selections.length > 0) {
      await tx.kimaiSourceMapping.createMany({
        data: selections.map((selection) => ({
          userId,
          source: selection.source,
          sourceKey: selection.sourceKey,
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
): Promise<KimaiSourceMappingRecord | null> {
  if (task.source === "manual") {
    return null;
  }

  if (task.source === "jira") {
    if (!task.jiraProjectKey) {
      return null;
    }
    return getMapping(userId, "jira", task.jiraProjectKey);
  }

  if (task.source === "gitlab") {
    if (!task.gitlabProjectPath) {
      return null;
    }
    return getMapping(userId, "gitlab", task.gitlabProjectPath);
  }

  return null;
}
