import { prisma } from "@/lib/db";

export type WaitingColumnSelection = {
  projectKey: string;
  statusName: string;
};

export async function getWaitingColumns(userId: string) {
  return prisma.jiraWaitingColumn.findMany({
    where: { userId },
    orderBy: [{ projectKey: "asc" }, { statusName: "asc" }],
  });
}

export async function replaceWaitingColumns(
  userId: string,
  selections: WaitingColumnSelection[],
) {
  await prisma.$transaction(async (tx) => {
    await tx.jiraWaitingColumn.deleteMany({ where: { userId } });
    if (selections.length > 0) {
      await tx.jiraWaitingColumn.createMany({
        data: selections.map((selection) => ({
          userId,
          projectKey: selection.projectKey,
          statusName: selection.statusName,
        })),
      });
    }
  });
}
