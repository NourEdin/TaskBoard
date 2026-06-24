"use client";

import { useEffect, useState } from "react";
import { useJiraListNavigation } from "@/app/components/jira-list-frame";
import {
  computeJiraTotalPages,
  JIRA_PARAM_SEARCH,
  type JiraListParams,
  type JiraSortDirection,
  type JiraSortField,
} from "@/lib/jira-list-params";
import type { JiraFilterOptions } from "@/lib/jira";

type JiraListToolbarProps = {
  listParams: JiraListParams;
  filterOptions: JiraFilterOptions;
  page: number;
  hasNextPage: boolean;
  totalCount: number;
  visibleCount: number;
};

const controlClassName =
  "min-h-11 w-full rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

export function JiraListToolbar({
  listParams,
  filterOptions,
  page,
  hasNextPage,
  totalCount,
  visibleCount,
}: JiraListToolbarProps) {
  const { navigate, isPending } = useJiraListNavigation();
  const [searchDraft, setSearchDraft] = useState(listParams.search);
  const totalPages = computeJiraTotalPages(totalCount);

  useEffect(() => {
    setSearchDraft(listParams.search);
  }, [listParams.search]);

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate({ search: searchDraft.trim(), page: 1, pageToken: null });
  }

  return (
    <div className="space-y-3 border-b border-border px-4 py-4">
      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="jira-search" className="sr-only">
          Search Jira issues
        </label>
        <input
          id="jira-search"
          name={JIRA_PARAM_SEARCH}
          type="search"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search by key or summary"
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

      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input
          id="jira-filter-active-sprints"
          type="checkbox"
          disabled={isPending}
          checked={listParams.activeSprintsOnly}
          onChange={(event) =>
            navigate({
              activeSprintsOnly: event.target.checked,
              page: 1,
              pageToken: null,
            })
          }
          className="size-4 rounded border border-input"
        />
        <span className="font-medium">Active sprints only</span>
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label htmlFor="jira-filter-project" className="space-y-1 text-sm">
          <span className="font-medium">Project</span>
          <select
            id="jira-filter-project"
            disabled={isPending}
            className={controlClassName}
            value={listParams.filters.project ?? ""}
            onChange={(event) =>
              navigate({
                project: event.target.value,
                page: 1,
                pageToken: null,
              })
            }
          >
            <option value="">All projects</option>
            {filterOptions.projects.map((project) => (
              <option key={project} value={project}>
                {project}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="jira-filter-priority" className="space-y-1 text-sm">
          <span className="font-medium">Priority</span>
          <select
            id="jira-filter-priority"
            disabled={isPending}
            className={controlClassName}
            value={listParams.filters.priority ?? ""}
            onChange={(event) =>
              navigate({
                priority: event.target.value,
                page: 1,
                pageToken: null,
              })
            }
          >
            <option value="">All priorities</option>
            {filterOptions.priorities.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="jira-filter-status" className="space-y-1 text-sm">
          <span className="font-medium">Status</span>
          <select
            id="jira-filter-status"
            disabled={isPending}
            className={controlClassName}
            value={listParams.filters.status ?? ""}
            onChange={(event) =>
              navigate({
                status: event.target.value,
                page: 1,
                pageToken: null,
              })
            }
          >
            <option value="">All statuses</option>
            {filterOptions.statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="jira-sort-field" className="space-y-1 text-sm">
          <span className="font-medium">Sort by</span>
          <select
            id="jira-sort-field"
            disabled={isPending}
            className={controlClassName}
            value={listParams.sort.field}
            onChange={(event) =>
              navigate({
                sortField: event.target.value as JiraSortField,
                page: 1,
                pageToken: null,
              })
            }
          >
            <option value="project">Project</option>
            <option value="priority">Priority</option>
            <option value="status">Status</option>
          </select>
        </label>

        <label htmlFor="jira-sort-order" className="space-y-1 text-sm">
          <span className="font-medium">Direction</span>
          <select
            id="jira-sort-order"
            disabled={isPending}
            className={controlClassName}
            value={listParams.sort.direction}
            onChange={(event) =>
              navigate({
                sortOrder: event.target.value as JiraSortDirection,
                page: 1,
                pageToken: null,
              })
            }
          >
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>
            {totalCount} {totalCount === 1 ? "ticket" : "tickets"} · {visibleCount}{" "}
            visible · {totalPages} {totalPages === 1 ? "page" : "pages"}
          </p>
          <p>
            Page {page}
            {totalPages > 0 ? ` of ${totalPages}` : ""}
          </p>
          {isPending ? (
            <p className="flex items-center gap-2 text-foreground" role="status">
              <span
                className="inline-block size-3.5 animate-spin rounded-full border-2 border-muted-foreground border-t-primary"
                aria-hidden="true"
              />
              Loading…
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isPending || page <= 1}
            onClick={() =>
              navigate({
                page: Math.max(1, page - 1),
                pageToken: null,
              })
            }
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={isPending || !hasNextPage}
            onClick={() =>
              navigate({
                page: page + 1,
                pageToken: null,
              })
            }
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
