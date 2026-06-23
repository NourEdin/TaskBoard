import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  createTodo,
  deleteTodo,
  listTodos,
  updateTodo,
  validateTodoTitle,
} from "@/lib/todos";

vi.mock("@/lib/db", () => ({
  prisma: {
    manualTodo: {
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

const mockedPrisma = prisma as unknown as {
  manualTodo: {
    findMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    updateMany: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
  };
};

describe("validateTodoTitle", () => {
  it("rejects empty titles", () => {
    expect(validateTodoTitle("")).toEqual({
      ok: false,
      error: "Title is required.",
    });
  });

  it("rejects whitespace-only titles", () => {
    expect(validateTodoTitle("   ")).toEqual({
      ok: false,
      error: "Title is required.",
    });
  });

  it("rejects titles over 500 characters", () => {
    const result = validateTodoTitle("a".repeat(501));
    expect(result).toEqual({
      ok: false,
      error: "Title must be at most 500 characters.",
    });
  });

  it("trims valid titles", () => {
    expect(validateTodoTitle("  Buy milk  ")).toEqual({
      ok: true,
      title: "Buy milk",
    });
  });
});

describe("createTodo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("persists with correct userId and returns created row", async () => {
    const created = {
      id: "todo-1",
      userId: "user-a",
      title: "Buy milk",
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockedPrisma.manualTodo.create.mockResolvedValue(created);

    const result = await createTodo("user-a", "  Buy milk  ");

    expect(result).toEqual({ todo: created });
    expect(mockedPrisma.manualTodo.create).toHaveBeenCalledWith({
      data: { userId: "user-a", title: "Buy milk" },
    });
  });
});

describe("listTodos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns only the requesting user's todos newest-first", async () => {
    const todos = [
      {
        id: "todo-2",
        userId: "user-a",
        title: "Second",
        completed: false,
        createdAt: new Date("2026-06-23T12:00:00Z"),
        updatedAt: new Date("2026-06-23T12:00:00Z"),
      },
      {
        id: "todo-1",
        userId: "user-a",
        title: "First",
        completed: false,
        createdAt: new Date("2026-06-23T11:00:00Z"),
        updatedAt: new Date("2026-06-23T11:00:00Z"),
      },
    ];
    mockedPrisma.manualTodo.findMany.mockResolvedValue(todos);

    const result = await listTodos("user-a");

    expect(result).toEqual(todos);
    expect(mockedPrisma.manualTodo.findMany).toHaveBeenCalledWith({
      where: { userId: "user-a" },
      orderBy: { createdAt: "desc" },
    });
  });
});

describe("updateTodo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates title and completed when id and userId match", async () => {
    const updated = {
      id: "todo-1",
      userId: "user-a",
      title: "Buy oat milk",
      completed: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockedPrisma.manualTodo.updateMany.mockResolvedValue({ count: 1 });
    mockedPrisma.manualTodo.findFirst.mockResolvedValue(updated);

    const result = await updateTodo("user-a", "todo-1", {
      title: "Buy oat milk",
      completed: true,
    });

    expect(result).toEqual({ todo: updated });
    expect(mockedPrisma.manualTodo.updateMany).toHaveBeenCalledWith({
      where: { id: "todo-1", userId: "user-a" },
      data: { title: "Buy oat milk", completed: true },
    });
  });

  it("does not update when userId mismatches", async () => {
    mockedPrisma.manualTodo.updateMany.mockResolvedValue({ count: 0 });

    const result = await updateTodo("user-b", "todo-1", { completed: true });

    expect(result).toEqual({ error: "Todo not found." });
  });
});

describe("deleteTodo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes when id and userId match", async () => {
    mockedPrisma.manualTodo.deleteMany.mockResolvedValue({ count: 1 });

    const result = await deleteTodo("user-a", "todo-1");

    expect(result).toEqual({ ok: true });
    expect(mockedPrisma.manualTodo.deleteMany).toHaveBeenCalledWith({
      where: { id: "todo-1", userId: "user-a" },
    });
  });

  it("does not delete when userId mismatches", async () => {
    mockedPrisma.manualTodo.deleteMany.mockResolvedValue({ count: 0 });

    const result = await deleteTodo("user-b", "todo-1");

    expect(result).toEqual({ error: "Todo not found." });
  });
});
