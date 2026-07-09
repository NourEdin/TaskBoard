"use client";

import { useActionState } from "react";
import {
  clearGitLabTokenAction,
  saveGitLabTokenAction,
  testGitLabTokenAction,
  type IntegrationActionState,
} from "@/app/actions/integrations";

type GitLabIntegrationsFormProps = {
  hasToken: boolean;
  baseUrl: string | null;
};

const initialState: IntegrationActionState = {};

const inputClassName =
  "w-full rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

export function GitLabIntegrationsForm({
  hasToken,
  baseUrl,
}: GitLabIntegrationsFormProps) {
  const [state, formAction, pending] = useActionState(
    saveGitLabTokenAction,
    initialState,
  );
  const [testState, testAction, testPending] = useActionState(
    testGitLabTokenAction,
    initialState,
  );

  return (
    <div className="space-y-6">
      {baseUrl ? (
        <p className="text-sm text-muted-foreground">
          GitLab instance:{" "}
          <span className="font-medium text-foreground">{baseUrl}</span>{" "}
          (configured by your administrator)
        </p>
      ) : (
        <p className="text-sm text-destructive" role="alert">
          GITLAB_BASE_URL is not set. Your administrator must configure it
          before GitLab merge requests can be used.
        </p>
      )}

      {hasToken ? (
        <p className="text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <span
              className="size-2 rounded-full bg-green-500"
              aria-hidden="true"
            />
            Token saved
          </span>{" "}
          — enter a new token below to replace it.
        </p>
      ) : null}

      <form action={formAction} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="gitlabApiToken" className="text-sm font-medium">
            GitLab personal access token
          </label>
          <input
            id="gitlabApiToken"
            name="apiToken"
            type="password"
            autoComplete="off"
            required={!hasToken}
            maxLength={512}
            placeholder={hasToken ? "Enter new token to replace" : "Paste API token"}
            className={inputClassName}
          />
          <p className="text-xs text-muted-foreground">
            Create a personal access token with the{" "}
            <span className="font-medium text-foreground">read_api</span> scope
            in your GitLab profile settings.
          </p>
        </div>

        {state.error ? (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}
        {state.success ? (
          <p className="text-sm text-foreground" role="status">
            {state.success}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {hasToken ? "Update token" : "Save token"}
          </button>
        </div>
      </form>

      {hasToken ? (
        <div className="space-y-4 border-t border-border pt-6">
          <form action={testAction} className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Verify the saved token can read your GitLab profile and merge
              request lists.
            </p>
            {testState.error ? (
              <p className="text-sm text-destructive" role="alert">
                {testState.error}
              </p>
            ) : null}
            {testState.success ? (
              <p className="text-sm text-foreground" role="status">
                {testState.success}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={testPending || pending || !baseUrl}
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60"
            >
              {testPending ? "Testing…" : "Test connection"}
            </button>
          </form>

          <form action={clearGitLabTokenAction}>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] px-4 text-sm font-medium text-destructive transition-colors hover:bg-muted"
            >
              Remove token
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
