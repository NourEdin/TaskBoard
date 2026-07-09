"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  applyGitLabListQueryToSearchParams,
  type GitLabListParams,
  type GitLabQueue,
  type GitLabSortDirection,
  type GitLabSortField,
  type GitLabStateFilter,
} from "@/lib/gitlab-list-params";

type NavigateOverrides = Partial<{
  search: string;
  project: string;
  queue: GitLabQueue | "";
  state: GitLabStateFilter | "";
  sortField: GitLabSortField;
  sortOrder: GitLabSortDirection;
}>;

type GitLabListNavigationContextValue = {
  navigate: (overrides: NavigateOverrides) => void;
  isPending: boolean;
};

type GitLabListCountsContextValue = {
  visibleCount: number;
  setVisibleCount: (count: number) => void;
};

const GitLabListNavigationContext =
  createContext<GitLabListNavigationContextValue | null>(null);

const GitLabListCountsContext = createContext<GitLabListCountsContextValue | null>(
  null,
);

export function useGitLabListNavigation(): GitLabListNavigationContextValue {
  const context = useContext(GitLabListNavigationContext);
  if (!context) {
    throw new Error(
      "useGitLabListNavigation must be used within GitLabListFrame",
    );
  }
  return context;
}

export function useGitLabListCounts(): GitLabListCountsContextValue {
  const context = useContext(GitLabListCountsContext);
  if (!context) {
    throw new Error("useGitLabListCounts must be used within GitLabListFrame");
  }
  return context;
}

type GitLabListFrameProps = {
  listKey: string;
  listParams: GitLabListParams;
  initialVisibleCount: number;
  children: ReactNode;
};

export function GitLabListFrame({
  listKey,
  listParams,
  initialVisibleCount,
  children,
}: GitLabListFrameProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [visibleCount, setVisibleCount] = useState(initialVisibleCount);

  useEffect(() => {
    setVisibleCount(initialVisibleCount);
  }, [listKey, initialVisibleCount]);

  function navigate(overrides: NavigateOverrides) {
    const query = applyGitLabListQueryToSearchParams(
      new URLSearchParams(searchParams.toString()),
      listParams,
      overrides,
    );

    startTransition(() => {
      router.push(query ? `/${query}` : "/", { scroll: false });
    });
  }

  return (
    <GitLabListNavigationContext.Provider value={{ navigate, isPending }}>
      <GitLabListCountsContext.Provider value={{ visibleCount, setVisibleCount }}>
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
              Loading GitLab merge requests
            </p>
          ) : null}
        </div>
      </GitLabListCountsContext.Provider>
    </GitLabListNavigationContext.Provider>
  );
}
