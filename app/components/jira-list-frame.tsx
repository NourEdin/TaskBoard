"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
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
  activeSprintsOnly: boolean;
}>;

type JiraListNavigationContextValue = {
  navigate: (overrides: NavigateOverrides) => void;
  isPending: boolean;
};

type JiraListCountsContextValue = {
  visibleCount: number;
  setVisibleCount: (count: number) => void;
};

const JiraListNavigationContext =
  createContext<JiraListNavigationContextValue | null>(null);

const JiraListCountsContext = createContext<JiraListCountsContextValue | null>(
  null,
);

export function useJiraListNavigation(): JiraListNavigationContextValue {
  const context = useContext(JiraListNavigationContext);
  if (!context) {
    throw new Error("useJiraListNavigation must be used within JiraListFrame");
  }
  return context;
}

export function useJiraListCounts(): JiraListCountsContextValue {
  const context = useContext(JiraListCountsContext);
  if (!context) {
    throw new Error("useJiraListCounts must be used within JiraListFrame");
  }
  return context;
}

type JiraListFrameProps = {
  listParams: JiraListParams;
  initialVisibleCount: number;
  children: ReactNode;
};

export function JiraListFrame({
  listParams,
  initialVisibleCount,
  children,
}: JiraListFrameProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [visibleCount, setVisibleCount] = useState(initialVisibleCount);

  useEffect(() => {
    setVisibleCount(initialVisibleCount);
  }, [initialVisibleCount]);

  function navigate(overrides: NavigateOverrides) {
    startTransition(() => {
      router.push(`/${buildJiraListQuery(listParams, overrides)}`, {
        scroll: false,
      });
    });
  }

  return (
    <JiraListNavigationContext.Provider value={{ navigate, isPending }}>
      <JiraListCountsContext.Provider value={{ visibleCount, setVisibleCount }}>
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
      </JiraListCountsContext.Provider>
    </JiraListNavigationContext.Provider>
  );
}
