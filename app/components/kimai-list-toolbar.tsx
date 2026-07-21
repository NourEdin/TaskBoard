"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useKimaiListCounts,
  useKimaiListNavigation,
} from "@/app/components/kimai-list-frame";
import {
  KIMAI_PARAM_SEARCH,
  type KimaiListParams,
  type KimaiRangePreset,
  type KimaiSortDirection,
  type KimaiSortField,
  type KimaiStateFilter,
} from "@/lib/kimai-list-params";
import type { KimaiActivity, KimaiProject } from "@/lib/kimai/types";

export type KimaiFilterOptions = {
  projects: KimaiProject[];
  activities: KimaiActivity[];
};

type KimaiListToolbarProps = {
  listParams: KimaiListParams;
  filterOptions: KimaiFilterOptions;
  totalCount?: number;
};

const controlClassName =
  "min-h-11 w-full rounded-[var(--radius)] border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background";

export function KimaiListToolbar({
  listParams,
  filterOptions,
  totalCount,
}: KimaiListToolbarProps) {
  const { navigate, isPending } = useKimaiListNavigation();
  const { visibleCount } = useKimaiListCounts();
  const [searchDraft, setSearchDraft] = useState(listParams.search);

  useEffect(() => {
    setSearchDraft(listParams.search);
  }, [listParams.search]);

  const activityOptions = useMemo(() => {
    const projectId = listParams.filters.project;
    if (!projectId) {
      return [];
    }
    return filterOptions.activities;
  }, [filterOptions.activities, listParams.filters.project]);

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Prefer the live input value over React state so submit stays correct if
    // fill/onChange races a remount (Playwright + controlled inputs).
    const formData = new FormData(event.currentTarget);
    const search = String(formData.get(KIMAI_PARAM_SEARCH) ?? "").trim();
    setSearchDraft(search);
    navigate({ search });
  }

  const countLabel =
    totalCount !== undefined
      ? `${totalCount} ${totalCount === 1 ? "entry" : "entries"}`
      : `${visibleCount} ${visibleCount === 1 ? "entry" : "entries"}`;

  return (
    <div className="space-y-3 border-b border-border px-4 py-4">
      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="kimai-search" className="sr-only">
          Search Kimai timesheets
        </label>
        <input
          id="kimai-search"
          name={KIMAI_PARAM_SEARCH}
          type="search"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search by description"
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <label htmlFor="kimai-filter-project" className="space-y-1 text-sm">
          <span className="font-medium">Project</span>
          <select
            id="kimai-filter-project"
            disabled={isPending}
            className={controlClassName}
            value={listParams.filters.project ?? ""}
            onChange={(event) =>
              navigate({
                project: event.target.value,
                activity: "",
              })
            }
          >
            <option value="">All projects</option>
            {filterOptions.projects.map((project) => (
              <option key={project.id} value={String(project.id)}>
                {project.name}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="kimai-filter-activity" className="space-y-1 text-sm">
          <span className="font-medium">Activity</span>
          <select
            id="kimai-filter-activity"
            disabled={isPending || !listParams.filters.project}
            className={controlClassName}
            value={listParams.filters.activity ?? ""}
            onChange={(event) =>
              navigate({
                activity: event.target.value,
              })
            }
          >
            <option value="">
              {listParams.filters.project
                ? "All activities"
                : "Select a project first"}
            </option>
            {activityOptions.map((activity) => (
              <option key={activity.id} value={String(activity.id)}>
                {activity.name}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="kimai-filter-state" className="space-y-1 text-sm">
          <span className="font-medium">State</span>
          <select
            id="kimai-filter-state"
            disabled={isPending}
            className={controlClassName}
            value={listParams.filters.state ?? ""}
            onChange={(event) =>
              navigate({
                state: event.target.value as KimaiStateFilter | "",
              })
            }
          >
            <option value="">All states</option>
            <option value="running">Running</option>
            <option value="stopped">Stopped</option>
          </select>
        </label>

        <label htmlFor="kimai-filter-range" className="space-y-1 text-sm">
          <span className="font-medium">Date range</span>
          <select
            id="kimai-filter-range"
            disabled={isPending}
            className={controlClassName}
            value={listParams.range}
            onChange={(event) =>
              navigate({
                range: event.target.value as KimaiRangePreset,
              })
            }
          >
            <option value="all">All time</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </label>

        <label htmlFor="kimai-sort-field" className="space-y-1 text-sm">
          <span className="font-medium">Sort by</span>
          <select
            id="kimai-sort-field"
            disabled={isPending}
            className={controlClassName}
            value={listParams.sort.field}
            onChange={(event) =>
              navigate({
                sortField: event.target.value as KimaiSortField,
              })
            }
          >
            <option value="begin">Start time</option>
            <option value="end">End time</option>
          </select>
        </label>

        <label htmlFor="kimai-sort-order" className="space-y-1 text-sm">
          <span className="font-medium">Direction</span>
          <select
            id="kimai-sort-order"
            disabled={isPending}
            className={controlClassName}
            value={listParams.sort.direction}
            onChange={(event) =>
              navigate({
                sortOrder: event.target.value as KimaiSortDirection,
              })
            }
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </label>
      </div>

      <div className="text-sm text-muted-foreground">
        <p>
          {countLabel} · {visibleCount} visible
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
