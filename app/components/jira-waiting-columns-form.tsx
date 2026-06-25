"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  saveJiraWaitingColumnsAction,
  type CustomizationActionState,
} from "@/app/actions/customization";
import type { JiraProjectStatusGroup } from "@/lib/jira-project-statuses";

type JiraWaitingColumnsFormProps = {
  projects: JiraProjectStatusGroup[];
  selectedKeys: Set<string>;
};

const initialState: CustomizationActionState = {};

function selectionKey(projectKey: string, statusName: string) {
  return `${projectKey}|${statusName}`;
}

export function JiraWaitingColumnsForm({
  projects,
  selectedKeys,
}: JiraWaitingColumnsFormProps) {
  const [state, formAction, pending] = useActionState(
    saveJiraWaitingColumnsAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-6">
      {projects.map((project) => (
        <fieldset
          key={project.projectKey}
          className="rounded-[var(--radius)] border border-border p-4"
        >
          <legend className="px-1 text-sm font-medium text-foreground">
            {project.projectName}{" "}
            <span className="text-muted-foreground">({project.projectKey})</span>
          </legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {project.statuses.map((statusName) => {
              const key = selectionKey(project.projectKey, statusName);
              return (
                <label
                  key={key}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius)] px-2 text-sm hover:bg-muted/50"
                >
                  <input
                    type="checkbox"
                    name="waitingColumn"
                    value={key}
                    defaultChecked={selectedKeys.has(key)}
                    className="size-4 rounded border-input accent-primary"
                  />
                  <span>{statusName}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          Save waiting columns
        </button>
        {state.error ? (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}
        {state.success ? (
          <p className="text-sm text-muted-foreground">{state.success}</p>
        ) : null}
      </div>
    </form>
  );
}

export function JiraWaitingColumnsEmptyState({
  hasToken,
}: {
  hasToken: boolean;
}) {
  if (!hasToken) {
    return (
      <p className="text-sm text-muted-foreground">
        Connect Jira to load project statuses.{" "}
        <Link
          href="/settings/integrations"
          className="font-medium text-primary hover:underline"
        >
          Add your API token
        </Link>
        .
      </p>
    );
  }

  return (
    <p className="text-sm text-muted-foreground">
      No open issues are assigned to you in Jira, so there are no projects to
      configure yet.
    </p>
  );
}
