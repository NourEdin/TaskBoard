"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { loadMoreKimaiTimesheetsAction } from "@/app/actions/kimai";
import { KimaiTimesheetRowComponent } from "@/app/components/kimai-timesheet-row";
import { useKimaiListCounts } from "@/app/components/kimai-list-frame";
import { useKimaiTimer } from "@/app/components/kimai-timer-provider";
import type { KimaiTimesheetRow } from "@/lib/kimai-list-query";
import type { KimaiListParams } from "@/lib/kimai-list-params";

type KimaiTimesheetListProps = {
  initialRows: KimaiTimesheetRow[];
  listParams: KimaiListParams;
  initialPage: number;
  initialIsLast: boolean;
  kimaiBaseUrl: string;
};

export function KimaiTimesheetList({
  initialRows,
  listParams,
  initialPage,
  initialIsLast,
  kimaiBaseUrl,
}: KimaiTimesheetListProps) {
  const { setVisibleCount } = useKimaiListCounts();
  const { lastStoppedRow } = useKimaiTimer();
  const [rows, setRows] = useState(initialRows);
  const [page, setPage] = useState(initialPage);
  const [isLast, setIsLast] = useState(initialIsLast);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  useEffect(() => {
    setRows(initialRows);
    setPage(initialPage);
    setIsLast(initialIsLast);
  }, [initialRows, initialPage, initialIsLast]);

  useEffect(() => {
    if (!lastStoppedRow) {
      return;
    }

    setRows((currentRows) => {
      const index = currentRows.findIndex((row) => row.id === lastStoppedRow.id);
      if (index === -1) {
        return currentRows;
      }

      const nextRows = [...currentRows];
      nextRows[index] = lastStoppedRow;
      return nextRows;
    });
  }, [lastStoppedRow]);

  useEffect(() => {
    setVisibleCount(rows.length);
  }, [rows.length, setVisibleCount]);

  async function handleLoadMore() {
    setIsLoadingMore(true);
    setLoadMoreError(null);

    const result = await loadMoreKimaiTimesheetsAction(listParams, page + 1);

    setIsLoadingMore(false);

    if (!result.ok) {
      setLoadMoreError(result.error);
      return;
    }

    const existingIds = new Set(rows.map((row) => row.id));
    const nextRows = result.rows.filter((row) => !existingIds.has(row.id));
    const mergedRows = [...rows, ...nextRows];

    setRows(mergedRows);
    setVisibleCount(mergedRows.length);
    setPage(result.page);
    setIsLast(result.isLast);
  }

  return (
    <div>
      <div className="max-h-[32rem] overflow-y-auto">
        <ul>
          {rows.map((row) => (
            <KimaiTimesheetRowComponent
              key={row.id}
              row={row}
              kimaiBaseUrl={kimaiBaseUrl}
            />
          ))}
        </ul>
      </div>
      {!isLast ? (
        <div className="border-t border-border px-4 py-3">
          {loadMoreError ? (
            <p className="mb-3 text-sm text-destructive" role="alert">
              {loadMoreError}
            </p>
          ) : null}
          <button
            type="button"
            disabled={isLoadingMore}
            onClick={handleLoadMore}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius)] border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {isLoadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
