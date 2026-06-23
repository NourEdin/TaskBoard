import { AddTodoForm } from "@/app/components/add-todo-form";
import { TodoRow } from "@/app/components/todo-row";
import type { ManualTodo } from "@prisma/client";

type TodoListProps = {
  todos: ManualTodo[];
};

export function TodoList({ todos }: TodoListProps) {
  if (todos.length === 0) {
    return (
      <div className="flex flex-col items-center gap-6 px-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">
          No todos yet. Add your first task below.
        </p>
        <div className="w-full max-w-md">
          <AddTodoForm idPrefix="empty" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <AddTodoForm />
      <ul className="divide-y divide-border rounded-[var(--radius)] border border-border">
        {todos.map((todo) => (
          <TodoRow key={todo.id} todo={todo} />
        ))}
      </ul>
    </div>
  );
}
