"use client";

import { useActionState, useEffect, useState } from "react";
import {
  deleteTodoAction,
  toggleTodoAction,
  updateTodoTitleAction,
  type TodoActionState,
} from "@/app/actions/todos";

type Todo = {
  id: string;
  title: string;
  completed: boolean;
};

const initialState: TodoActionState = {};

const ghostButtonClassName =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius)] px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted";

const destructiveButtonClassName =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius)] px-3 text-sm font-medium text-destructive transition-colors hover:bg-muted";

const inputClassName =
  "min-w-0 flex-1 rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

export function TodoRow({ todo }: { todo: Todo }) {
  const [editing, setEditing] = useState(false);
  const [completed, setCompleted] = useState(todo.completed);
  const [state, formAction, pending] = useActionState(
    updateTodoTitleAction,
    initialState,
  );

  useEffect(() => {
    setCompleted(todo.completed);
  }, [todo.completed]);

  return (
    <li className="border-b border-border last:border-b-0">
      <div className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
          <form action={toggleTodoAction} className="shrink-0">
            <input type="hidden" name="id" value={todo.id} />
            <input
              type="hidden"
              name="completed"
              value={String(todo.completed)}
            />
            <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
              <input
                type="checkbox"
                checked={completed}
                onChange={(event) => {
                  setCompleted((current) => !current);
                  event.currentTarget.form?.requestSubmit();
                }}
                className="size-5 rounded border-input accent-primary focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
                aria-label={`Mark "${todo.title}" as ${completed ? "incomplete" : "complete"}`}
              />
            </label>
          </form>

          <span className="shrink-0 rounded-[var(--radius)] bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
            Manual
          </span>

          {editing ? (
            <form
              action={formAction}
              className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center"
              onSubmit={() => setEditing(false)}
            >
              <input type="hidden" name="id" value={todo.id} />
              <input
                name="title"
                type="text"
                defaultValue={todo.title}
                required
                maxLength={500}
                className={inputClassName}
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={pending}
                  className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className={ghostButtonClassName}
                >
                  Cancel
                </button>
              </div>
              {state.error ? (
                <p className="text-sm text-destructive sm:basis-full" role="alert">
                  {state.error}
                </p>
              ) : null}
            </form>
          ) : (
            <span
              className={`min-w-0 flex-1 break-words text-sm ${
                completed
                  ? "text-muted-foreground line-through"
                  : "text-foreground"
              }`}
            >
              {todo.title}
            </span>
          )}
        </div>

        {!editing ? (
          <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className={ghostButtonClassName}
            >
              Edit
            </button>
            <form action={deleteTodoAction}>
              <input type="hidden" name="id" value={todo.id} />
              <button type="submit" className={destructiveButtonClassName}>
                Delete
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </li>
  );
}
