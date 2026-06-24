"use client";

import { useEffect, useState } from "react";
import { loadMoreJiraIssuesAction } from "@/app/actions/jira";
import { JiraIssueRow } from "@/app/components/jira-issue-row";
import { useJiraListCounts } from "@/app/components/jira-list-frame";
import type { JiraIssue } from "@/lib/jira";
import type { JiraListParams } from "@/lib/jira-list-params";

type JiraIssueListProps = {
  initialIssues: JiraIssue[];
  listParams: JiraListParams;
  initialPage: number;
  initialIsLast: boolean;
};

export function JiraIssueList({
  initialIssues,
  listParams,
  initialPage,
  initialIsLast,
}: JiraIssueListProps) {
  const { setVisibleCount } = useJiraListCounts();
  const [issues, setIssues] = useState(initialIssues);
  const [page, setPage] = useState(initialPage);
  const [isLast, setIsLast] = useState(initialIsLast);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  useEffect(() => {
    setVisibleCount(issues.length);
  }, [issues.length, setVisibleCount]);

  async function handleLoadMore() {
    setIsLoadingMore(true);
    setLoadMoreError(null);

    const result = await loadMoreJiraIssuesAction(listParams, page + 1);

    setIsLoadingMore(false);

    if (!result.ok) {
      setLoadMoreError(result.error);
      return;
    }

    setIssues((current) => [...current, ...result.issues]);
    setPage(result.page);
    setIsLast(result.isLast);
  }

  return (
    <div>
      <div className="max-h-[32rem] overflow-y-auto">
        <ul>
          {issues.map((issue) => (
            <JiraIssueRow key={issue.key} issue={issue} />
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
