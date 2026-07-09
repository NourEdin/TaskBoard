"use client";

import { useEffect, useState } from "react";
import { loadMoreGitLabMergeRequestsAction } from "@/app/actions/gitlab";
import { GitLabMrRow } from "@/app/components/gitlab-mr-row";
import { useGitLabListCounts } from "@/app/components/gitlab-list-frame";
import type { GitLabMergeRequest } from "@/lib/gitlab/client";
import type { GitLabListParams } from "@/lib/gitlab-list-params";

type GitLabMrListProps = {
  initialMergeRequests: GitLabMergeRequest[];
  listParams: GitLabListParams;
  initialPage: number;
  initialIsLast: boolean;
};

export function GitLabMrList({
  initialMergeRequests,
  listParams,
  initialPage,
  initialIsLast,
}: GitLabMrListProps) {
  const { setVisibleCount } = useGitLabListCounts();
  const [mergeRequests, setMergeRequests] = useState(initialMergeRequests);
  const [page, setPage] = useState(initialPage);
  const [isLast, setIsLast] = useState(initialIsLast);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  useEffect(() => {
    setVisibleCount(mergeRequests.length);
  }, [mergeRequests.length, setVisibleCount]);

  async function handleLoadMore() {
    setIsLoadingMore(true);
    setLoadMoreError(null);

    const result = await loadMoreGitLabMergeRequestsAction(listParams, page + 1);

    setIsLoadingMore(false);

    if (!result.ok) {
      setLoadMoreError(result.error);
      return;
    }

    setMergeRequests((current) => [...current, ...result.mergeRequests]);
    setPage(result.page);
    setIsLast(result.isLast);
  }

  return (
    <div>
      <div className="max-h-[32rem] overflow-y-auto">
        <ul>
          {mergeRequests.map((mergeRequest) => (
            <GitLabMrRow key={mergeRequest.id} mergeRequest={mergeRequest} />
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
