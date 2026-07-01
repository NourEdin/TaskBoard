import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  deleteMapping,
  getMapping,
  listMappings,
  resolveKimaiTarget,
  upsertMapping,
} from "@/lib/kimai-mappings";

vi.mock("@/lib/db", () => ({
  prisma: {
    kimaiProjectMapping: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

const mockedPrisma = prisma as unknown as {
  kimaiProjectMapping: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
  };
};

const sampleMapping = {
  id: "map-1",
  userId: "user-a",
  jiraProjectKey: "RTG",
  kimaiProjectId: 10,
  kimaiActivityId: 20,
  createdAt: new Date("2026-06-25T10:00:00.000Z"),
  updatedAt: new Date("2026-06-25T10:00:00.000Z"),
};

describe("mapping queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("gets a mapping scoped to the user and Jira project key", async () => {
    mockedPrisma.kimaiProjectMapping.findUnique.mockResolvedValue(sampleMapping);

    const mapping = await getMapping("user-a", "RTG");

    expect(mapping).toEqual(sampleMapping);
    expect(mockedPrisma.kimaiProjectMapping.findUnique).toHaveBeenCalledWith({
      where: {
        userId_jiraProjectKey: { userId: "user-a", jiraProjectKey: "RTG" },
      },
    });
  });

  it("lists mappings scoped to the user", async () => {
    mockedPrisma.kimaiProjectMapping.findMany.mockResolvedValue([sampleMapping]);

    const mappings = await listMappings("user-a");

    expect(mappings).toEqual([sampleMapping]);
    expect(mockedPrisma.kimaiProjectMapping.findMany).toHaveBeenCalledWith({
      where: { userId: "user-a" },
      orderBy: { jiraProjectKey: "asc" },
    });
  });
});

describe("mapping mutations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("upserts mappings scoped to the user", async () => {
    mockedPrisma.kimaiProjectMapping.upsert.mockResolvedValue(sampleMapping);

    await upsertMapping("user-a", "RTG", 10, 20);

    expect(mockedPrisma.kimaiProjectMapping.upsert).toHaveBeenCalledWith({
      where: {
        userId_jiraProjectKey: { userId: "user-a", jiraProjectKey: "RTG" },
      },
      create: {
        userId: "user-a",
        jiraProjectKey: "RTG",
        kimaiProjectId: 10,
        kimaiActivityId: 20,
      },
      update: {
        kimaiProjectId: 10,
        kimaiActivityId: 20,
      },
    });
  });

  it("deletes mappings scoped to the user", async () => {
    await deleteMapping("user-a", "RTG");

    expect(mockedPrisma.kimaiProjectMapping.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-a", jiraProjectKey: "RTG" },
    });
  });
});

describe("resolveKimaiTarget", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the mapping when a Jira project mapping exists", async () => {
    mockedPrisma.kimaiProjectMapping.findUnique.mockResolvedValue(sampleMapping);

    const target = await resolveKimaiTarget("user-a", {
      source: "jira",
      externalId: "RTG-42",
      label: "RTG-42: Fix timer",
      jiraProjectKey: "RTG",
    });

    expect(target).toEqual(sampleMapping);
    expect(mockedPrisma.kimaiProjectMapping.findUnique).toHaveBeenCalledWith({
      where: {
        userId_jiraProjectKey: { userId: "user-a", jiraProjectKey: "RTG" },
      },
    });
  });

  it("returns null when no Jira project mapping exists", async () => {
    mockedPrisma.kimaiProjectMapping.findUnique.mockResolvedValue(null);

    const target = await resolveKimaiTarget("user-a", {
      source: "jira",
      externalId: "RTG-99",
      label: "RTG-99: Unmapped issue",
      jiraProjectKey: "RTG",
    });

    expect(target).toBeNull();
  });

  it("returns null for manual todos without querying mappings", async () => {
    const target = await resolveKimaiTarget("user-a", {
      source: "manual",
      externalId: "todo-1",
      label: "Write docs",
    });

    expect(target).toBeNull();
    expect(mockedPrisma.kimaiProjectMapping.findUnique).not.toHaveBeenCalled();
  });
});
