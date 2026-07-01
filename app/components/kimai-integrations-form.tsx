"use client";

import { useActionState } from "react";
import {
  clearKimaiTokenAction,
  saveKimaiTokenAction,
  type IntegrationActionState,
} from "@/app/actions/integrations";

type KimaiIntegrationsFormProps = {
  hasToken: boolean;
  baseUrl: string | null;
};

const initialState: IntegrationActionState = {};

const inputClassName =
  "w-full rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

export function KimaiIntegrationsForm({
  hasToken,
  baseUrl,
}: KimaiIntegrationsFormProps) {
  const [state, formAction, pending] = useActionState(
    saveKimaiTokenAction,
    initialState,
  );

  return (
    <div className="space-y-6">
      {baseUrl ? (
        <p className="text-sm text-muted-foreground">
          Kimai instance:{" "}
          <span className="font-medium text-foreground">{baseUrl}</span>{" "}
          (configured by your administrator)
        </p>
      ) : (
        <p className="text-sm text-destructive" role="alert">
          KIMAI_BASE_URL is not set. Your administrator must configure it before
          Kimai time tracking can be used.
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
          <label htmlFor="kimaiApiToken" className="text-sm font-medium">
            Kimai API token
          </label>
          <input
            id="kimaiApiToken"
            name="apiToken"
            type="password"
            autoComplete="off"
            required={!hasToken}
            maxLength={512}
            placeholder={hasToken ? "Enter new token to replace" : "Paste API token"}
            className={inputClassName}
          />
          <p className="text-xs text-muted-foreground">
            Create an API token in your Kimai profile settings.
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
        <form action={clearKimaiTokenAction}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] px-4 text-sm font-medium text-destructive transition-colors hover:bg-muted"
          >
            Remove token
          </button>
        </form>
      ) : null}
    </div>
  );
}
