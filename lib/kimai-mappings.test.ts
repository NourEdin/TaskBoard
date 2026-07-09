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
    kimaiSourceMapping: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

const mockedPrisma = prisma as unknown as {
  kimaiSourceMapping: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
  };
};

const sampleJiraMapping = {
  id: "map-1",
  userId: "user-a",
  source: "jira",
  sourceKey: "RTG",
  kimaiProjectId: 10,
  kimaiActivityId: 20,
  createdAt: new Date("2026-06-25T10:00:00.000Z"),
  updatedAt: new Date("2026-06-25T10:00:00.000Z"),
};

const sampleGitLabMapping = {
  id: "map-2",
  userId: "user-a",
  source: "gitlab",
  sourceKey: "group/service",
  kimaiProjectId: 11,
  kimaiActivityId: 21,
  createdAt: new Date("2026-06-25T10:00:00.000Z"),
  updatedAt: new Date("2026-06-25T10:00:00.000Z"),
};

describe("mapping queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("gets a mapping scoped to the user, source, and source key", async () => {
    mockedPrisma.kimaiSourceMapping.findUnique.mockResolvedValue(sampleJiraMapping);

    const mapping = await getMapping("user-a", "jira", "RTG");

    expect(mapping).toEqual(sampleJiraMapping);
    expect(mockedPrisma.kimaiSourceMapping.findUnique).toHaveBeenCalledWith({
      where: {
        userId_source_sourceKey: {
          userId: "user-a",
          source: "jira",
          sourceKey: "RTG",
        },
      },
    });
  });

  it("lists mappings scoped to the user", async () => {
    mockedPrisma.kimaiSourceMapping.findMany.mockResolvedValue([
      sampleJiraMapping,
      sampleGitLabMapping,
    ]);

    const mappings = await listMappings("user-a");

    expect(mappings).toEqual([sampleJiraMapping, sampleGitLabMapping]);
    expect(mockedPrisma.kimaiSourceMapping.findMany).toHaveBeenCalledWith({
      where: { userId: "user-a" },
      orderBy: [{ source: "asc" }, { sourceKey: "asc" }],
    });
  });

  it("lists mappings filtered by source", async () => {
    mockedPrisma.kimaiSourceMapping.findMany.mockResolvedValue([sampleGitLabMapping]);

    const mappings = await listMappings("user-a", "gitlab");

    expect(mappings).toEqual([sampleGitLabMapping]);
    expect(mockedPrisma.kimaiSourceMapping.findMany).toHaveBeenCalledWith({
      where: { userId: "user-a", source: "gitlab" },
      orderBy: [{ source: "asc" }, { sourceKey: "asc" }],
    });
  });
});

describe("mapping mutations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("upserts mappings scoped to the user and source", async () => {
    mockedPrisma.kimaiSourceMapping.upsert.mockResolvedValue(sampleJiraMapping);

    await upsertMapping("user-a", "jira", "RTG", 10, 20);

    expect(mockedPrisma.kimaiSourceMapping.upsert).toHaveBeenCalledWith({
      where: {
        userId_source_sourceKey: {
          userId: "user-a",
          source: "jira",
          sourceKey: "RTG",
        },
      },
      create: {
        userId: "user-a",
        source: "jira",
        sourceKey: "RTG",
        kimaiProjectId: 10,
        kimaiActivityId: 20,
      },
      update: {
        kimaiProjectId: 10,
        kimaiActivityId: 20,
      },
    });
  });

  it("deletes mappings scoped to the user and source", async () => {
    await deleteMapping("user-a", "gitlab", "group/service");

    expect(mockedPrisma.kimaiSourceMapping.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: "user-a",
        source: "gitlab",
        sourceKey: "group/service",
      },
    });
  });
});

describe("resolveKimaiTarget", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the mapping when a Jira project mapping exists", async () => {
    mockedPrisma.kimaiSourceMapping.findUnique.mockResolvedValue(sampleJiraMapping);

    const target = await resolveKimaiTarget("user-a", {
      source: "jira",
      externalId: "RTG-42",
      label: "RTG-42: Fix timer",
      jiraProjectKey: "RTG",
    });

    expect(target).toEqual(sampleJiraMapping);
    expect(mockedPrisma.kimaiSourceMapping.findUnique).toHaveBeenCalledWith({
      where: {
        userId_source_sourceKey: {
          userId: "user-a",
          source: "jira",
          sourceKey: "RTG",
        },
      },
    });
  });

  it("returns the mapping when a GitLab project mapping exists", async () => {
    mockedPrisma.kimaiSourceMapping.findUnique.mockResolvedValue(sampleGitLabMapping);

    const target = await resolveKimaiTarget("user-a", {
      source: "gitlab",
      externalId: "!42",
      label: "Fix login",
      gitlabProjectPath: "group/service",
    });

    expect(target).toEqual(sampleGitLabMapping);
    expect(mockedPrisma.kimaiSourceMapping.findUnique).toHaveBeenCalledWith({
      where: {
        userId_source_sourceKey: {
          userId: "user-a",
          source: "gitlab",
          sourceKey: "group/service",
        },
      },
    });
  });

  it("returns null when no Jira project mapping exists", async () => {
    mockedPrisma.kimaiSourceMapping.findUnique.mockResolvedValue(null);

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
    expect(mockedPrisma.kimaiSourceMapping.findUnique).not.toHaveBeenCalled();
  });
});
