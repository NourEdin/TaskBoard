"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  loadKimaiActivitiesForProjectAction,
  loadKimaiFilterOptionsAction,
} from "@/app/actions/kimai";
import { startTimerAction } from "@/app/actions/timer";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import type { KimaiActivity, KimaiProject, TimerTaskRef } from "@/lib/kimai/types";

const controlClassName =
  "min-h-11 w-full rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

type KimaiStartModalProps = {
  task: TimerTaskRef;
  kimaiProjects: KimaiProject[];
  onClose: () => void;
};

function TaskContextSummary({ task }: { task: TimerTaskRef }) {
  const title = task.label.trim() || "Untitled";

  if (task.source === "gitlab") {
    const reference = task.gitlabProjectPath
      ? `${task.gitlabProjectPath}${task.externalId}`
      : task.externalId;

    return (
      <div className="mt-3 rounded-[var(--radius)] border border-border bg-muted/30 px-3 py-2.5 text-sm">
        <p className="font-medium text-foreground">
          <span className="text-orange-400">GitLab</span>
          <span className="text-muted-foreground"> · </span>
          <span className="break-all">{reference}</span>
        </p>
        <p className="mt-1 break-words text-muted-foreground">{title}</p>
      </div>
    );
  }

  if (task.source === "jira") {
    return (
      <div className="mt-3 rounded-[var(--radius)] border border-border bg-muted/30 px-3 py-2.5 text-sm">
        <p className="font-medium text-foreground">
          <span className="text-blue-400">Jira</span>
          <span className="text-muted-foreground"> · </span>
          <span>{task.externalId}</span>
          {task.jiraProjectKey ? (
            <span className="text-muted-foreground"> ({task.jiraProjectKey})</span>
          ) : null}
        </p>
        <p className="mt-1 break-words text-muted-foreground">{title}</p>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-[var(--radius)] border border-border bg-muted/30 px-3 py-2.5 text-sm">
      <p className="break-words font-medium text-foreground">{title}</p>
    </div>
  );
}

export function KimaiStartModal({
  task,
  kimaiProjects: initialProjects,
  onClose,
}: KimaiStartModalProps) {
  const { applyTimerResult } = useKimaiTimer();
  const [kimaiProjects, setKimaiProjects] = useState(initialProjects);
  const [projectActivities, setProjectActivities] = useState<KimaiActivity[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoadingOptions, startLoadOptions] = useTransition();
  const [isLoadingActivities, startLoadActivities] = useTransition();
  const [projectId, setProjectId] = useState("");
  const [activityId, setActivityId] = useState("");
  const [rememberMapping, setRememberMapping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const showRemember = task.source === "jira" || task.source === "gitlab";
  const rememberLabel =
    task.source === "gitlab"
      ? "Remember for this GitLab project"
      : "Remember for this Jira project";
  const taskIntroLabel =
    task.source === "gitlab"
      ? "this merge request"
      : task.source === "jira"
        ? "this issue"
        : "this task";

  useEffect(() => {
    startLoadOptions(async () => {
      const result = await loadKimaiFilterOptionsAction();
      if (!result.ok) {
        setLoadError(result.error);
        return;
      }

      setKimaiProjects(result.projects);
      setLoadError(null);
    });
  }, []);

  const canStart =
    !isLoadingOptions &&
    !isLoadingActivities &&
    !loadError &&
    projectId !== "" &&
    activityId !== "" &&
    projectActivities.some((activity) => String(activity.id) === activityId);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isPending, onClose]);

  function handleProjectChange(nextProjectId: string) {
    setProjectId(nextProjectId);
    setActivityId("");
    setError(null);
    setProjectActivities([]);

    if (nextProjectId === "") {
      return;
    }

    const parsedProjectId = Number(nextProjectId);
    startLoadActivities(async () => {
      const result = await loadKimaiActivitiesForProjectAction(parsedProjectId);
      if (!result.ok) {
        setLoadError(result.error);
        return;
      }

      setProjectActivities(result.activities);
      setLoadError(null);
    });
  }

  function handleStart() {
    if (!canStart) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await startTimerAction({
        task,
        projectId: Number(projectId),
        activityId: Number(activityId),
        rememberMapping: showRemember ? rememberMapping : false,
      });

      applyTimerResult(result);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-background/80 backdrop-blur-sm"
        aria-label="Close dialog"
        onClick={() => {
          if (!isPending) {
            onClose();
          }
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="kimai-start-modal-title"
        className="relative z-10 w-full max-w-md rounded-[var(--radius)] border border-border bg-card p-6 shadow-lg"
      >
        <h2
          id="kimai-start-modal-title"
          className="font-display text-lg font-semibold tracking-tight"
        >
          Start timer
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose a Kimai project and activity for {taskIntroLabel}.
        </p>
        <TaskContextSummary task={task} />

        {isLoadingOptions ? (
          <p className="mt-5 text-sm text-muted-foreground" role="status">
            Loading Kimai projects…
          </p>
        ) : null}

        {loadError ? (
          <p className="mt-5 text-sm text-destructive" role="alert">
            {loadError}
          </p>
        ) : null}

        {!isLoadingOptions && !loadError && kimaiProjects.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">
            No Kimai projects are visible for your account. Create a project in
            Kimai or check your API token permissions.
          </p>
        ) : null}

        {!isLoadingOptions && !loadError && kimaiProjects.length > 0 ? (
          <div className="mt-5 space-y-4">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Kimai project</span>
              <select
                value={projectId}
                onChange={(event) => handleProjectChange(event.target.value)}
                className={controlClassName}
                disabled={isPending}
                aria-label="Kimai project"
              >
                <option value="">Select project</option>
                {kimaiProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">Kimai activity</span>
              <select
                value={activityId}
                onChange={(event) => {
                  setActivityId(event.target.value);
                  setError(null);
                }}
                disabled={!projectId || isPending || isLoadingActivities}
                className={controlClassName}
                aria-label="Kimai activity"
              >
                <option value="">
                  {isLoadingActivities ? "Loading activities…" : "Select activity"}
                </option>
                {projectActivities.map((activity) => (
                  <option key={activity.id} value={activity.id}>
                    {activity.name}
                  </option>
                ))}
              </select>
            </label>

            {showRemember ? (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={rememberMapping}
                  onChange={(event) => setRememberMapping(event.target.checked)}
                  disabled={isPending}
                  className="mt-0.5 size-4 rounded border-input accent-primary"
                />
                <span>{rememberLabel}</span>
              </label>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p className="mt-4 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] border border-input bg-background px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
          >
            Cancel
          </button>
          {!loadError && kimaiProjects.length > 0 ? (
            <button
              type="button"
              onClick={handleStart}
              disabled={!canStart || isPending}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {isPending ? "Starting…" : "Start timer"}
            </button>
          ) : loadError ? (
            <Link
              href="/settings/integrations"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Open Integrations
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
