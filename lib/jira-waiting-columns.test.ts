import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  getWaitingColumns,
  replaceWaitingColumns,
} from "@/lib/jira-waiting-columns";

vi.mock("@/lib/db", () => ({
  prisma: {
    jiraWaitingColumn: {
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const mockedPrisma = prisma as unknown as {
  jiraWaitingColumn: {
    findMany: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
    createMany: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

describe("getWaitingColumns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scopes queries to the user", async () => {
    mockedPrisma.jiraWaitingColumn.findMany.mockResolvedValue([]);

    await getWaitingColumns("user-a");

    expect(mockedPrisma.jiraWaitingColumn.findMany).toHaveBeenCalledWith({
      where: { userId: "user-a" },
      orderBy: [{ projectKey: "asc" }, { statusName: "asc" }],
    });
  });
});

describe("replaceWaitingColumns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedPrisma.$transaction.mockImplementation(async (callback) =>
      callback({
        jiraWaitingColumn: {
          deleteMany: mockedPrisma.jiraWaitingColumn.deleteMany,
          createMany: mockedPrisma.jiraWaitingColumn.createMany,
        },
      }),
    );
  });

  it("replaces all rows for the user in a transaction", async () => {
    mockedPrisma.jiraWaitingColumn.deleteMany.mockResolvedValue({ count: 1 });
    mockedPrisma.jiraWaitingColumn.createMany.mockResolvedValue({ count: 2 });

    await replaceWaitingColumns("user-a", [
      { projectKey: "RTG", statusName: "In Review" },
      { projectKey: "WEB", statusName: "Waiting for Review" },
    ]);

    expect(mockedPrisma.jiraWaitingColumn.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-a" },
    });
    expect(mockedPrisma.jiraWaitingColumn.createMany).toHaveBeenCalledWith({
      data: [
        {
          userId: "user-a",
          projectKey: "RTG",
          statusName: "In Review",
        },
        {
          userId: "user-a",
          projectKey: "WEB",
          statusName: "Waiting for Review",
        },
      ],
    });
  });

  it("clears rows when selections are empty", async () => {
    mockedPrisma.jiraWaitingColumn.deleteMany.mockResolvedValue({ count: 2 });

    await replaceWaitingColumns("user-a", []);

    expect(mockedPrisma.jiraWaitingColumn.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-a" },
    });
    expect(mockedPrisma.jiraWaitingColumn.createMany).not.toHaveBeenCalled();
  });
});
