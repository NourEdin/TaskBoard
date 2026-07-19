import {
  fetchGitLabQueueMergeRequests,
  mapGitLabMergeRequest,
} from "@/lib/gitlab/client";
import {
  getStaleReviewDays,
  isStaleByUpdatedAt,
  mapToFocusGitLabMergeRequest,
  type FocusGitLabMergeRequest,
  type FocusGitLabRule,
} from "@/lib/focus";

export type FocusGitLabFetchResult =
  | { ok: true; mergeRequests: FocusGitLabMergeRequest[] }
  | { ok: false; error: string };

export type FocusGitLabCandidate = {
  id: number;
  iid: number;
  title: string;
  projectPath: string;
  webUrl: string;
  authorName: string;
  isDraft: boolean;
  isWip: boolean;
  updatedAt: string;
  state: string;
};

export function isOpenedNonDraftMr(mr: FocusGitLabCandidate): boolean {
  return mr.state === "opened" && !mr.isDraft && !mr.isWip;
}

export function filterFocusReviewerCandidates<T extends FocusGitLabCandidate>(
  mergeRequests: T[],
): T[] {
  return mergeRequests.filter(isOpenedNonDraftMr);
}

export function filterFocusStaleOwnedCandidates<T extends FocusGitLabCandidate>(
  mergeRequests: T[],
  staleDays: number,
  now: Date = new Date(),
): T[] {
  return mergeRequests.filter(
    (mr) =>
      isOpenedNonDraftMr(mr) &&
      isStaleByUpdatedAt(mr.updatedAt, staleDays, now),
  );
}

export function mapFocusGitLabMergeRequests(
  mergeRequests: FocusGitLabCandidate[],
  rule: FocusGitLabRule,
): FocusGitLabMergeRequest[] {
  return mergeRequests.map((mr) => mapToFocusGitLabMergeRequest(mr, rule));
}

export async function fetchFocusGitLabMergeRequests({
  apiToken,
  userId,
  staleDays = getStaleReviewDays(),
  now = new Date(),
  fetchFn,
}: {
  apiToken: string;
  userId: number;
  staleDays?: number;
  now?: Date;
  fetchFn?: typeof fetch;
}): Promise<FocusGitLabFetchResult> {
  const [reviewerResult, authorResult] = await Promise.all([
    fetchGitLabQueueMergeRequests({
      apiToken,
      userId,
      queue: "reviewer",
      fetchFn,
    }),
    fetchGitLabQueueMergeRequests({
      apiToken,
      userId,
      queue: "author",
      fetchFn,
    }),
  ]);

  if (!reviewerResult.ok) {
    return reviewerResult;
  }
  if (!authorResult.ok) {
    return authorResult;
  }

  const reviewerMrs = mapFocusGitLabMergeRequests(
    filterFocusReviewerCandidates(reviewerResult.items),
    "reviewer",
  );
  const staleOwnedMrs = mapFocusGitLabMergeRequests(
    filterFocusStaleOwnedCandidates(authorResult.items, staleDays, now),
    "stale_owned_awaiting",
  );

  return {
    ok: true,
    mergeRequests: [...reviewerMrs, ...staleOwnedMrs],
  };
}

/** Test helper: map raw GitLab API fixtures to focus candidates. */
export function mapFocusGitLabCandidateFromApi(
  raw: Parameters<typeof mapGitLabMergeRequest>[0],
  queue: "reviewer" | "author",
  baseUrl: string,
): FocusGitLabCandidate | null {
  const mapped = mapGitLabMergeRequest(raw, queue, baseUrl);
  if (!mapped) {
    return null;
  }
  return {
    id: mapped.id,
    iid: mapped.iid,
    title: mapped.title,
    projectPath: mapped.projectPath,
    webUrl: mapped.webUrl,
    authorName: mapped.authorName,
    isDraft: mapped.isDraft,
    isWip: mapped.isWip,
    updatedAt: mapped.updatedAt,
    state: mapped.state,
  };
}
