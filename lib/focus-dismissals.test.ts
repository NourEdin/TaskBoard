import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  filterDismissedItems,
  getActiveDismissals,
  hideItem,
  isDismissalActive,
  restoreItem,
  snoozeItem,
} from "@/lib/focus-dismissals";

vi.mock("@/lib/db", () => ({
  prisma: {
    focusDismissal: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

const mockedPrisma = prisma as unknown as {
  focusDismissal: {
    findMany: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
  };
};

describe("isDismissalActive", () => {
  const now = new Date("2026-06-25T12:00:00.000Z");

  it("treats hide dismissals as always active", () => {
    expect(isDismissalActive({ kind: "hide", snoozeUntil: null }, now)).toBe(
      true,
    );
  });

  it("treats future snoozes as active", () => {
    expect(
      isDismissalActive(
        {
          kind: "snooze",
          snoozeUntil: new Date("2026-06-26T00:00:00.000Z"),
        },
        now,
      ),
    ).toBe(true);
  });

  it("treats expired snoozes as inactive", () => {
    expect(
      isDismissalActive(
        {
          kind: "snooze",
          snoozeUntil: new Date("2026-06-24T00:00:00.000Z"),
        },
        now,
      ),
    ).toBe(false);
  });
});

describe("getActiveDismissals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("filters expired snoozes", async () => {
    const now = new Date("2026-06-25T12:00:00.000Z");
    mockedPrisma.focusDismissal.findMany.mockResolvedValue([
      {
        id: "1",
        userId: "user-a",
        source: "jira",
        externalId: "RTG-1",
        kind: "hide",
        snoozeUntil: null,
      },
      {
        id: "2",
        userId: "user-a",
        source: "jira",
        externalId: "RTG-2",
        kind: "snooze",
        snoozeUntil: new Date("2026-06-26T00:00:00.000Z"),
      },
      {
        id: "3",
        userId: "user-a",
        source: "jira",
        externalId: "RTG-3",
        kind: "snooze",
        snoozeUntil: new Date("2026-06-24T00:00:00.000Z"),
      },
    ]);

    const active = await getActiveDismissals("user-a", now);

    expect(active.map((dismissal) => dismissal.externalId)).toEqual([
      "RTG-1",
      "RTG-2",
    ]);
  });
});

describe("filterDismissedItems", () => {
  const items = [
    { key: "RTG-1", summary: "One" },
    { key: "RTG-2", summary: "Two" },
    { key: "RTG-3", summary: "Three" },
  ];

  it("removes hidden and active snoozed items", () => {
    const now = new Date("2026-06-25T12:00:00.000Z");
    const filtered = filterDismissedItems(
      items,
      [
        {
          source: "jira",
          externalId: "RTG-1",
          kind: "hide",
          snoozeUntil: null,
        },
        {
          source: "jira",
          externalId: "RTG-2",
          kind: "snooze",
          snoozeUntil: new Date("2026-06-26T00:00:00.000Z"),
        },
        {
          source: "jira",
          externalId: "RTG-3",
          kind: "snooze",
          snoozeUntil: new Date("2026-06-24T00:00:00.000Z"),
        },
      ],
      "jira",
      now,
    );

    expect(filtered.map((item) => item.key)).toEqual(["RTG-3"]);
  });
});

describe("dismissal mutations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("upserts hide dismissals scoped to the user", async () => {
    await hideItem("user-a", "jira", "RTG-42");

    expect(mockedPrisma.focusDismissal.upsert).toHaveBeenCalledWith({
      where: {
        userId_source_externalId: {
          userId: "user-a",
          source: "jira",
          externalId: "RTG-42",
        },
      },
      create: {
        userId: "user-a",
        source: "jira",
        externalId: "RTG-42",
        kind: "hide",
      },
      update: { kind: "hide", snoozeUntil: null },
    });
  });

  it("upserts snooze dismissals with snoozeUntil", async () => {
    const snoozeUntil = new Date("2026-06-26T00:00:00.000Z");
    await snoozeItem("user-a", "jira", "RTG-42", snoozeUntil);

    expect(mockedPrisma.focusDismissal.upsert).toHaveBeenCalledWith({
      where: {
        userId_source_externalId: {
          userId: "user-a",
          source: "jira",
          externalId: "RTG-42",
        },
      },
      create: {
        userId: "user-a",
        source: "jira",
        externalId: "RTG-42",
        kind: "snooze",
        snoozeUntil,
      },
      update: { kind: "snooze", snoozeUntil },
    });
  });

  it("deletes dismissals scoped to the user", async () => {
    await restoreItem("user-a", "jira", "RTG-42");

    expect(mockedPrisma.focusDismissal.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-a", source: "jira", externalId: "RTG-42" },
    });
  });
});
