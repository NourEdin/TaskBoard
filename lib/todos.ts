import { prisma } from "@/lib/db";

const TITLE_MIN_LENGTH = 1;
const TITLE_MAX_LENGTH = 500;

export type TodoTitleValidationResult =
  | { ok: true; title: string }
  | { ok: false; error: string };

export function validateTodoTitle(raw: string): TodoTitleValidationResult {
  const title = raw.trim();

  if (title.length < TITLE_MIN_LENGTH) {
    return { ok: false, error: "Title is required." };
  }

  if (title.length > TITLE_MAX_LENGTH) {
    return { ok: false, error: "Title must be at most 500 characters." };
  }

  return { ok: true, title };
}

export async function listTodos(userId: string) {
  return prisma.manualTodo.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createTodo(userId: string, rawTitle: string) {
  const validation = validateTodoTitle(rawTitle);
  if (!validation.ok) {
    return { error: validation.error } as const;
  }

  const todo = await prisma.manualTodo.create({
    data: {
      userId,
      title: validation.title,
    },
  });

  return { todo } as const;
}

export async function updateTodo(
  userId: string,
  id: string,
  data: { title?: string; completed?: boolean },
) {
  const updateData: { title?: string; completed?: boolean } = {};

  if (data.title !== undefined) {
    const validation = validateTodoTitle(data.title);
    if (!validation.ok) {
      return { error: validation.error } as const;
    }
    updateData.title = validation.title;
  }

  if (data.completed !== undefined) {
    updateData.completed = data.completed;
  }

  if (Object.keys(updateData).length === 0) {
    return { error: "Nothing to update." } as const;
  }

  const result = await prisma.manualTodo.updateMany({
    where: { id, userId },
    data: updateData,
  });

  if (result.count === 0) {
    return { error: "Todo not found." } as const;
  }

  const todo = await prisma.manualTodo.findFirst({
    where: { id, userId },
  });

  return { todo } as const;
}

export async function deleteTodo(userId: string, id: string) {
  const result = await prisma.manualTodo.deleteMany({
    where: { id, userId },
  });

  if (result.count === 0) {
    return { error: "Todo not found." } as const;
  }

  return { ok: true } as const;
}
