"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  saveKimaiMappingsAction,
  type CustomizationActionState,
} from "@/app/actions/customization";
import { loadKimaiActivitiesForProjectAction } from "@/app/actions/kimai";
import type { KimaiActivity, KimaiProject } from "@/lib/kimai/types";

type JiraProjectOption = {
  projectKey: string;
  projectName: string;
};

type KimaiMappingRow = {
  id: string;
  jiraProjectKey: string;
  kimaiProjectId: string;
  kimaiActivityId: string;
};

type KimaiMappingsFormProps = {
  jiraProjects: JiraProjectOption[];
  kimaiProjects: KimaiProject[];
  initialMappings: Array<{
    jiraProjectKey: string;
    kimaiProjectId: number;
    kimaiActivityId: number;
  }>;
};

const initialState: CustomizationActionState = {};

const controlClassName =
  "min-h-11 w-full rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

let nextRowId = 0;

function createRowId() {
  nextRowId += 1;
  return `kimai-mapping-row-${nextRowId}`;
}

function mappingRowValue(row: KimaiMappingRow) {
  return `${row.jiraProjectKey}|${row.kimaiProjectId}|${row.kimaiActivityId}`;
}

function toInitialRows(
  initialMappings: KimaiMappingsFormProps["initialMappings"],
): KimaiMappingRow[] {
  return initialMappings.map((mapping) => ({
    id: createRowId(),
    jiraProjectKey: mapping.jiraProjectKey,
    kimaiProjectId: String(mapping.kimaiProjectId),
    kimaiActivityId: String(mapping.kimaiActivityId),
  }));
}

function isRowComplete(row: KimaiMappingRow) {
  return (
    row.jiraProjectKey.trim() !== "" &&
    row.kimaiProjectId.trim() !== "" &&
    row.kimaiActivityId.trim() !== ""
  );
}

export function KimaiMappingsForm({
  jiraProjects,
  kimaiProjects,
  initialMappings,
}: KimaiMappingsFormProps) {
  const [state, formAction, pending] = useActionState(
    saveKimaiMappingsAction,
    initialState,
  );
  const [rows, setRows] = useState<KimaiMappingRow[]>(() =>
    toInitialRows(initialMappings),
  );
  const [activitiesByProject, setActivitiesByProject] = useState<
    Map<number, KimaiActivity[]>
  >(new Map());
  const [loadingProjectIds, setLoadingProjectIds] = useState<Set<number>>(
    new Set(),
  );
  const [activityLoadError, setActivityLoadError] = useState<string | null>(null);
  const pendingLoadsRef = useRef<Set<number>>(new Set());

  async function ensureProjectActivities(projectId: number) {
    if (pendingLoadsRef.current.has(projectId)) {
      return;
    }

    let alreadyLoaded = false;
    setActivitiesByProject((current) => {
      alreadyLoaded = current.has(projectId);
      return current;
    });
    if (alreadyLoaded) {
      return;
    }

    pendingLoadsRef.current.add(projectId);
    setLoadingProjectIds((current) => new Set(current).add(projectId));

    try {
      const result = await loadKimaiActivitiesForProjectAction(projectId);
      if (!result.ok) {
        setActivityLoadError(result.error);
        return;
      }

      setActivityLoadError(null);
      setActivitiesByProject((current) => {
        if (current.has(projectId)) {
          return current;
        }
        const next = new Map(current);
        next.set(projectId, result.activities);
        return next;
      });
    } finally {
      pendingLoadsRef.current.delete(projectId);
      setLoadingProjectIds((current) => {
        const next = new Set(current);
        next.delete(projectId);
        return next;
      });
    }
  }

  useEffect(() => {
    const projectIds = new Set(
      rows
        .map((row) => Number(row.kimaiProjectId))
        .filter((projectId) => Number.isFinite(projectId) && projectId > 0),
    );

    for (const projectId of projectIds) {
      void ensureProjectActivities(projectId);
    }
  }, [rows]);

  const usedJiraProjectKeys = new Set(
    rows.map((row) => row.jiraProjectKey).filter(Boolean),
  );

  function updateRow(rowId: string, patch: Partial<KimaiMappingRow>) {
    setRows((currentRows) =>
      currentRows.map((row) => (row.id === rowId ? { ...row, ...patch } : row)),
    );
  }

  function handleKimaiProjectChange(rowId: string, kimaiProjectId: string) {
    setRows((currentRows) =>
      currentRows.map((row) => {
        if (row.id !== rowId) {
          return row;
        }

        return {
          ...row,
          kimaiProjectId,
          kimaiActivityId: "",
        };
      }),
    );

    const parsedProjectId = Number(kimaiProjectId);
    if (Number.isFinite(parsedProjectId) && parsedProjectId > 0) {
      void ensureProjectActivities(parsedProjectId);
    }
  }

  function addRow() {
    setRows((currentRows) => [
      ...currentRows,
      {
        id: createRowId(),
        jiraProjectKey: "",
        kimaiProjectId: "",
        kimaiActivityId: "",
      },
    ]);
  }

  function removeRow(rowId: string) {
    setRows((currentRows) => currentRows.filter((row) => row.id !== rowId));
  }

  const completeRows = rows.filter(isRowComplete);

  return (
    <form action={formAction} className="space-y-6">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No mappings yet. Add a row to link a Jira project to Kimai project and
          activity.
        </p>
      ) : (
        <div className="space-y-4">
          {rows.map((row, index) => {
            const projectId = Number(row.kimaiProjectId);
            const projectActivities =
              Number.isFinite(projectId) && projectId > 0
                ? (activitiesByProject.get(projectId) ?? [])
                : [];
            const isLoadingActivities =
              Number.isFinite(projectId) &&
              projectId > 0 &&
              loadingProjectIds.has(projectId);

            return (
              <fieldset
                key={row.id}
                className="rounded-[var(--radius)] border border-border p-4"
              >
                <legend className="px-1 text-sm font-medium text-foreground">
                  Mapping {index + 1}
                </legend>
                <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <label className="space-y-1 text-sm">
                    <span className="font-medium">Jira project</span>
                    <select
                      value={row.jiraProjectKey}
                      onChange={(event) =>
                        updateRow(row.id, {
                          jiraProjectKey: event.target.value,
                        })
                      }
                      className={controlClassName}
                      aria-label={`Jira project for mapping ${index + 1}`}
                    >
                      <option value="">Select project</option>
                      {jiraProjects.map((project) => {
                        const isUsedElsewhere =
                          usedJiraProjectKeys.has(project.projectKey) &&
                          row.jiraProjectKey !== project.projectKey;
                        return (
                          <option
                            key={project.projectKey}
                            value={project.projectKey}
                            disabled={isUsedElsewhere}
                          >
                            {project.projectName} ({project.projectKey})
                          </option>
                        );
                      })}
                    </select>
                  </label>

                  <label className="space-y-1 text-sm">
                    <span className="font-medium">Kimai project</span>
                    <select
                      value={row.kimaiProjectId}
                      onChange={(event) =>
                        handleKimaiProjectChange(row.id, event.target.value)
                      }
                      className={controlClassName}
                      aria-label={`Kimai project for mapping ${index + 1}`}
                    >
                      <option value="">Select project</option>
                      {kimaiProjects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-sm">
                    <span className="font-medium">Kimai activity</span>
                    <select
                      value={row.kimaiActivityId}
                      onChange={(event) =>
                        updateRow(row.id, {
                          kimaiActivityId: event.target.value,
                        })
                      }
                      disabled={!row.kimaiProjectId || isLoadingActivities}
                      className={controlClassName}
                      aria-label={`Kimai activity for mapping ${index + 1}`}
                      aria-busy={isLoadingActivities}
                    >
                      <option value="">
                        {isLoadingActivities
                          ? "Loading activities…"
                          : "Select activity"}
                      </option>
                      {projectActivities.map((activity) => (
                        <option key={activity.id} value={activity.id}>
                          {activity.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] px-4 text-sm font-medium text-destructive transition-colors hover:bg-muted"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>
      )}

      {completeRows.map((row) => (
        <input
          key={row.id}
          type="hidden"
          name="kimaiMappingRow"
          value={mappingRowValue(row)}
        />
      ))}

      {activityLoadError ? (
        <p className="text-sm text-destructive" role="alert">
          {activityLoadError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={addRow}
          className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] border border-input bg-background px-4 text-sm font-medium text-foreground hover:bg-muted"
        >
          Add mapping
        </button>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          Save mappings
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

export function KimaiMappingsEmptyState({
  hasKimaiToken,
  hasKimaiBaseUrl,
}: {
  hasKimaiToken: boolean;
  hasKimaiBaseUrl: boolean;
}) {
  if (!hasKimaiBaseUrl) {
    return (
      <p className="text-sm text-destructive" role="alert">
        KIMAI_BASE_URL is not set. Your administrator must configure it before
        Kimai mappings can be managed.
      </p>
    );
  }

  if (!hasKimaiToken) {
    return (
      <p className="text-sm text-muted-foreground">
        Connect Kimai to load projects and activities.{" "}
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

  return null;
}

export function KimaiMappingsJiraEmptyState({ hasToken }: { hasToken: boolean }) {
  if (!hasToken) {
    return (
      <p className="text-sm text-muted-foreground">
        Connect Jira to choose which projects to map.{" "}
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
      No open issues are assigned to you in Jira, so there are no projects to map
      yet.
    </p>
  );
}
