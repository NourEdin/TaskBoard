"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import {
  deleteTodoAction,
  toggleTodoAction,
  updateTodoTitleAction,
  type TodoActionState,
} from "@/app/actions/todos";
import { TimerControlButton } from "@/app/components/timer-control-button";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import { getTimerActiveRowClass } from "@/lib/kimai/timer-row";
import {
  resolveTimerRowState,
  timerTaskRefFromManualTodo,
} from "@/lib/kimai/timer-task";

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
  const { hasKimaiToken = false, activeTimer = null, onStartWithoutMapping } =
    useKimaiTimer();
  const task = timerTaskRefFromManualTodo(todo);
  const { isActive, activeTimesheetId } = resolveTimerRowState(task, activeTimer);
  const [editing, setEditing] = useState(false);
  const [completed, setCompleted] = useState(todo.completed);
  const [isTogglePending, startToggleTransition] = useTransition();
  const [state, formAction, pending] = useActionState(
    updateTodoTitleAction,
    initialState,
  );

  useEffect(() => {
    setCompleted(todo.completed);
  }, [todo.completed]);

  function handleToggle(nextCompleted: boolean) {
    setCompleted(nextCompleted);

    startToggleTransition(async () => {
      const formData = new FormData();
      formData.set("id", todo.id);
      formData.set("completed", String(nextCompleted));
      await toggleTodoAction(formData);
    });
  }

  return (
    <li
      className={`border-b border-border last:border-b-0 ${getTimerActiveRowClass(isActive)}`}
    >
      <div className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
          <label className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center">
            <input
              type="checkbox"
              checked={completed}
              onChange={(event) => handleToggle(event.target.checked)}
              disabled={isTogglePending}
              className="size-5 rounded border-input accent-primary focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background disabled:opacity-60"
              aria-label={`Toggle complete for "${todo.title}"`}
            />
          </label>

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
            <TimerControlButton
              task={task}
              hasKimaiToken={hasKimaiToken}
              isActive={isActive}
              activeTimesheetId={activeTimesheetId}
              onStartWithoutMapping={onStartWithoutMapping}
            />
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
