"use client";

import { useActionState } from "react";
import { createTodoAction, type TodoActionState } from "@/app/actions/todos";

const initialState: TodoActionState = {};

const inputClassName =
  "w-full rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

const buttonClassName =
  "inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60";

type AddTodoFormProps = {
  idPrefix?: string;
};

export function AddTodoForm({ idPrefix = "add" }: AddTodoFormProps) {
  const [state, formAction, pending] = useActionState(
    createTodoAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="flex w-full flex-col gap-3 sm:flex-row sm:items-start"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label htmlFor={`${idPrefix}-title`} className="sr-only">
          Todo title
        </label>
        <input
          id={`${idPrefix}-title`}
          name="title"
          type="text"
          placeholder="What needs doing?"
          required
          maxLength={500}
          className={inputClassName}
        />
        {state.error ? (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}
      </div>
      <button type="submit" disabled={pending} className={buttonClassName}>
        {pending ? "Adding…" : "Add todo"}
      </button>
    </form>
  );
}
