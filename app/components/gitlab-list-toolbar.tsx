"use client";

import { useEffect, useState } from "react";
import {
  useGitLabListCounts,
  useGitLabListNavigation,
} from "@/app/components/gitlab-list-frame";
import {
  GITLAB_PARAM_SEARCH,
  type GitLabListParams,
  type GitLabQueue,
  type GitLabSortDirection,
  type GitLabSortField,
  type GitLabStateFilter,
} from "@/lib/gitlab-list-params";

type GitLabFilterOptions = {
  projectPaths: string[];
};

type GitLabListToolbarProps = {
  listParams: GitLabListParams;
  filterOptions: GitLabFilterOptions;
  totalCount: number;
};

const controlClassName =
  "min-h-11 w-full rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

export function GitLabListToolbar({
  listParams,
  filterOptions,
  totalCount,
}: GitLabListToolbarProps) {
  const { navigate, isPending } = useGitLabListNavigation();
  const { visibleCount } = useGitLabListCounts();
  const [searchDraft, setSearchDraft] = useState(listParams.search);

  useEffect(() => {
    setSearchDraft(listParams.search);
  }, [listParams.search]);

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Prefer the live input value over React state so submit stays correct if
    // fill/onChange races a remount (Playwright + controlled inputs).
    const formData = new FormData(event.currentTarget);
    const search = String(formData.get(GITLAB_PARAM_SEARCH) ?? "").trim();
    setSearchDraft(search);
    navigate({ search });
  }

  return (
    <div className="space-y-3 border-b border-border px-4 py-4">
      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="gitlab-search" className="sr-only">
          Search GitLab merge requests
        </label>
        <input
          id="gitlab-search"
          name={GITLAB_PARAM_SEARCH}
          type="search"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search by title or reference"
          className={`${controlClassName} sm:flex-1`}
        />
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Search
        </button>
      </form>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label htmlFor="gitlab-filter-queue" className="space-y-1 text-sm">
          <span className="font-medium">Queue</span>
          <select
            id="gitlab-filter-queue"
            disabled={isPending}
            className={controlClassName}
            value={listParams.queue}
            onChange={(event) =>
              navigate({
                queue: event.target.value as GitLabQueue | "",
              })
            }
          >
            <option value="all">All queues</option>
            <option value="reviewer">Pending my review</option>
            <option value="author">Created by me</option>
          </select>
        </label>

        <label htmlFor="gitlab-filter-project" className="space-y-1 text-sm">
          <span className="font-medium">Project</span>
          <select
            id="gitlab-filter-project"
            disabled={isPending}
            className={controlClassName}
            value={listParams.filters.projectPath ?? ""}
            onChange={(event) =>
              navigate({
                project: event.target.value,
              })
            }
          >
            <option value="">All projects</option>
            {filterOptions.projectPaths.map((projectPath) => (
              <option key={projectPath} value={projectPath}>
                {projectPath}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="gitlab-filter-state" className="space-y-1 text-sm">
          <span className="font-medium">State</span>
          <select
            id="gitlab-filter-state"
            disabled={isPending}
            className={controlClassName}
            value={listParams.filters.state ?? ""}
            onChange={(event) =>
              navigate({
                state: event.target.value as GitLabStateFilter | "",
              })
            }
          >
            <option value="">All states</option>
            <option value="opened">Opened</option>
            <option value="wip">WIP / draft</option>
          </select>
        </label>

        <label htmlFor="gitlab-sort-field" className="space-y-1 text-sm">
          <span className="font-medium">Sort by</span>
          <select
            id="gitlab-sort-field"
            disabled={isPending}
            className={controlClassName}
            value={listParams.sort.field}
            onChange={(event) =>
              navigate({
                sortField: event.target.value as GitLabSortField,
              })
            }
          >
            <option value="updated">Updated</option>
            <option value="created">Created</option>
            <option value="project">Project</option>
            <option value="title">Title</option>
          </select>
        </label>

        <label htmlFor="gitlab-sort-order" className="space-y-1 text-sm">
          <span className="font-medium">Direction</span>
          <select
            id="gitlab-sort-order"
            disabled={isPending}
            className={controlClassName}
            value={listParams.sort.direction}
            onChange={(event) =>
              navigate({
                sortOrder: event.target.value as GitLabSortDirection,
              })
            }
          >
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>
      </div>

      <div className="text-sm text-muted-foreground">
        <p>
          {totalCount} {totalCount === 1 ? "MR" : "MRs"} · {visibleCount} visible
        </p>
        {isPending ? (
          <p className="mt-1 flex items-center gap-2 text-foreground" role="status">
            <span
              className="inline-block size-3.5 animate-spin rounded-full border-2 border-muted-foreground border-t-primary"
              aria-hidden="true"
            />
            Loading…
          </p>
        ) : null}
      </div>
    </div>
  );
}
