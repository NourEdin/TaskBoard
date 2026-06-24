"use client";

import {
  createContext,
  useContext,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  buildJiraListQuery,
  type JiraListParams,
  type JiraSortDirection,
  type JiraSortField,
} from "@/lib/jira-list-params";

type NavigateOverrides = Partial<{
  search: string;
  project: string;
  priority: string;
  status: string;
  sortField: JiraSortField;
  sortOrder: JiraSortDirection;
  page: number;
  pageToken: string | null;
  activeSprintsOnly: boolean;
}>;

type JiraListNavigationContextValue = {
  navigate: (overrides: NavigateOverrides) => void;
  isPending: boolean;
};

const JiraListNavigationContext =
  createContext<JiraListNavigationContextValue | null>(null);

export function useJiraListNavigation(): JiraListNavigationContextValue {
  const context = useContext(JiraListNavigationContext);
  if (!context) {
    throw new Error("useJiraListNavigation must be used within JiraListFrame");
  }
  return context;
}

type JiraListFrameProps = {
  listParams: JiraListParams;
  children: ReactNode;
};

export function JiraListFrame({ listParams, children }: JiraListFrameProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function navigate(overrides: NavigateOverrides) {
    startTransition(() => {
      router.push(`/${buildJiraListQuery(listParams, overrides)}`, {
        scroll: false,
      });
    });
  }

  return (
    <JiraListNavigationContext.Provider value={{ navigate, isPending }}>
      <div
        className="relative mt-4 overflow-hidden rounded-[var(--radius)] border border-border bg-card"
        aria-busy={isPending}
      >
        {isPending ? (
          <div
            className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-muted"
            aria-hidden="true"
          >
            <div className="jira-list-loading-bar h-full w-1/3 bg-primary" />
          </div>
        ) : null}
        <div
          className={
            isPending
              ? "pointer-events-none opacity-60 transition-opacity"
              : "transition-opacity"
          }
        >
          {children}
        </div>
        {isPending ? (
          <p className="sr-only" role="status">
            Loading Jira issues
          </p>
        ) : null}
      </div>
    </JiraListNavigationContext.Provider>
  );
}
