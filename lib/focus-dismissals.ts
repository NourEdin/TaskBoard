import { prisma } from "@/lib/db";
import { getFocusExternalId, type FocusItem } from "@/lib/focus";

export type FocusDismissalKind = "hide" | "snooze";

export type FocusDismissalRecord = {
  kind: string;
  snoozeUntil: Date | null;
};

export function isDismissalActive(
  dismissal: FocusDismissalRecord,
  now: Date = new Date(),
): boolean {
  if (dismissal.kind === "hide") {
    return true;
  }
  if (dismissal.kind === "snooze" && dismissal.snoozeUntil) {
    return dismissal.snoozeUntil > now;
  }
  return false;
}

export async function getDismissals(userId: string) {
  return prisma.focusDismissal.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getActiveDismissals(userId: string, now: Date = new Date()) {
  const dismissals = await getDismissals(userId);
  return dismissals.filter((dismissal) => isDismissalActive(dismissal, now));
}

export async function hideItem(
  userId: string,
  source: string,
  externalId: string,
) {
  await prisma.focusDismissal.upsert({
    where: {
      userId_source_externalId: { userId, source, externalId },
    },
    create: { userId, source, externalId, kind: "hide" },
    update: { kind: "hide", snoozeUntil: null },
  });
}

export async function snoozeItem(
  userId: string,
  source: string,
  externalId: string,
  snoozeUntil: Date,
) {
  await prisma.focusDismissal.upsert({
    where: {
      userId_source_externalId: { userId, source, externalId },
    },
    create: { userId, source, externalId, kind: "snooze", snoozeUntil },
    update: { kind: "snooze", snoozeUntil },
  });
}

export async function restoreItem(
  userId: string,
  source: string,
  externalId: string,
) {
  await prisma.focusDismissal.deleteMany({
    where: { userId, source, externalId },
  });
}

function dismissalKey(source: string, externalId: string): string {
  return `${source}:${externalId}`;
}

export function filterDismissedFocusItems(
  items: FocusItem[],
  dismissals: Array<{
    source: string;
    externalId: string;
    kind: string;
    snoozeUntil: Date | null;
  }>,
  now: Date = new Date(),
): FocusItem[] {
  const dismissedKeys = new Set(
    dismissals
      .filter((dismissal) => isDismissalActive(dismissal, now))
      .map((dismissal) => dismissalKey(dismissal.source, dismissal.externalId)),
  );

  return items.filter(
    (item) =>
      !dismissedKeys.has(dismissalKey(item.source, getFocusExternalId(item))),
  );
}

/** @deprecated Use filterDismissedFocusItems for mixed-source Focus lists. */
export function filterDismissedItems<T extends { key: string }>(
  items: T[],
  dismissals: Array<{
    source: string;
    externalId: string;
    kind: string;
    snoozeUntil: Date | null;
  }>,
  source = "jira",
  now: Date = new Date(),
): T[] {
  const dismissedKeys = new Set(
    dismissals
      .filter(
        (dismissal) =>
          dismissal.source === source && isDismissalActive(dismissal, now),
      )
      .map((dismissal) => dismissal.externalId),
  );
  return items.filter((item) => !dismissedKeys.has(item.key));
}
