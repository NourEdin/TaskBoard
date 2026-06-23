"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  createTodo,
  deleteTodo,
  updateTodo,
} from "@/lib/todos";

export type TodoActionState = {
  error?: string;
};

async function requireUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.id ?? null;
}

export async function createTodoAction(
  _prevState: TodoActionState,
  formData: FormData,
): Promise<TodoActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { error: "You must be signed in." };
  }

  const title = String(formData.get("title") ?? "");
  const result = await createTodo(userId, title);

  if ("error" in result) {
    return { error: result.error };
  }

  revalidatePath("/");
  return {};
}

export async function toggleTodoAction(formData: FormData) {
  const userId = await requireUserId();
  if (!userId) {
    return;
  }

  const id = String(formData.get("id") ?? "");
  const completed = formData.get("completed") === "true";

  await updateTodo(userId, id, { completed: !completed });
  revalidatePath("/");
}

export async function updateTodoTitleAction(
  _prevState: TodoActionState,
  formData: FormData,
): Promise<TodoActionState> {
  const userId = await requireUserId();
  if (!userId) {
    return { error: "You must be signed in." };
  }

  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "");
  const result = await updateTodo(userId, id, { title });

  if ("error" in result) {
    return { error: result.error };
  }

  revalidatePath("/");
  return {};
}

export async function deleteTodoAction(formData: FormData) {
  const userId = await requireUserId();
  if (!userId) {
    return;
  }

  const id = String(formData.get("id") ?? "");
  await deleteTodo(userId, id);
  revalidatePath("/");
}
