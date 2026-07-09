import {
  capGitLabSearchTerm,
  GITLAB_PAGE_SIZE,
  normalizeGitLabSort,
  type GitLabListParams,
  type GitLabSortDirection,
  type GitLabSortField,
} from "@/lib/gitlab-list-params";

export type GitLabListFetchArgs = {
  queue: GitLabListParams["queue"];
  filters: GitLabListParams["filters"];
  search?: string;
  sort: { field: GitLabSortField; direction: GitLabSortDirection };
  page: number;
  perPage: number;
};

export function buildGitLabListFetchArgs(
  params: GitLabListParams,
): GitLabListFetchArgs {
  const search = capGitLabSearchTerm(params.search);

  return {
    queue: params.queue,
    filters: params.filters,
    search: search || undefined,
    sort: normalizeGitLabSort(params.sort),
    page: params.page,
    perPage: GITLAB_PAGE_SIZE,
  };
}

/** Build query string for a single-queue GitLab MR list request. */
export function buildGitLabMergeRequestsQuery({
  queue,
  userId,
  search,
  sort,
  page,
  perPage,
}: {
  queue: "reviewer" | "author";
  userId: number;
  search?: string;
  sort?: { field: GitLabSortField; direction: GitLabSortDirection };
  page: number;
  perPage: number;
}): string {
  const params = new URLSearchParams();
  params.set("state", "opened");
  params.set("draft", "false");
  params.set("page", String(page));
  params.set("per_page", String(perPage));

  if (queue === "reviewer") {
    // Prefer reviews_for_me; fallback documented as scope=all + reviewer_id.
    params.set("scope", "reviews_for_me");
  } else {
    params.set("author_id", String(userId));
    // Prefer approved=no when the GitLab instance supports it.
    params.set("approved", "no");
  }

  const sanitizedSearch = capGitLabSearchTerm(search ?? "");
  // Only forward plain title search to the API; !iid / project!iid are post-filtered.
  if (
    sanitizedSearch &&
    !sanitizedSearch.includes("!") &&
    !/^\d+$/.test(sanitizedSearch)
  ) {
    params.set("search", sanitizedSearch);
  }

  const normalizedSort = normalizeGitLabSort(sort);
  if (normalizedSort.field === "updated" || normalizedSort.field === "created") {
    params.set(
      "order_by",
      normalizedSort.field === "created" ? "created_at" : "updated_at",
    );
    params.set("sort", normalizedSort.direction);
  }

  return `?${params.toString()}`;
}
