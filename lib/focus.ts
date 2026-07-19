import type { FocusJiraIssue } from "@/lib/jira";
import { getStaleReviewDays } from "@/lib/jira";
import { sanitizeGitLabProjectPath } from "@/lib/gitlab-list-params";

export const MAX_JIRA_FOCUS_EXTERNAL_ID_LENGTH = 64;
export const MAX_GITLAB_FOCUS_EXTERNAL_ID_LENGTH = 520;
const JIRA_ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9]+-\d+$/;

export type FocusGitLabRule = "reviewer" | "stale_owned_awaiting";

export type FocusGitLabMergeRequest = {
  id: number;
  iid: number;
  title: string;
  projectPath: string;
  webUrl: string;
  authorName: string;
  isDraft: boolean;
  isWip: boolean;
  updatedAt: string;
  externalId: string;
  rule: FocusGitLabRule;
};

export type FocusJiraItem = FocusJiraIssue & { source: "jira" };
export type FocusGitLabItem = FocusGitLabMergeRequest & { source: "gitlab" };

export type FocusItem = FocusJiraItem | FocusGitLabItem;

/** GitLab Focus stale threshold — same env/constant as Jira Phase 5 (`STALE_REVIEW_DAYS`). */
export { getStaleReviewDays };

export function buildGitLabFocusExternalId(
  projectPath: string,
  iid: number,
): string {
  return `${projectPath}!${iid}`;
}

export function getFocusExternalId(item: FocusItem): string {
  return item.source === "jira" ? item.key : item.externalId;
}

export function getFocusUpdatedAt(item: FocusItem): string {
  return item.source === "jira" ? item.updated : item.updatedAt;
}

export function isFocusMyTasksRule(item: FocusItem): boolean {
  if (item.source === "jira") {
    return item.rule === "in_progress";
  }
  return item.rule === "reviewer";
}

export function isFocusNeedFollowUpRule(item: FocusItem): boolean {
  if (item.source === "jira") {
    return item.rule === "stale_waiting";
  }
  return item.rule === "stale_owned_awaiting";
}

export function compareFocusItems(a: FocusItem, b: FocusItem): number {
  return (
    new Date(getFocusUpdatedAt(b)).getTime() -
    new Date(getFocusUpdatedAt(a)).getTime()
  );
}

export function sortFocusItems(items: FocusItem[]): FocusItem[] {
  return [...items].sort(compareFocusItems);
}

export function toFocusJiraItem(issue: FocusJiraIssue): FocusJiraItem {
  return { ...issue, source: "jira" };
}

export function toFocusGitLabItem(
  mergeRequest: FocusGitLabMergeRequest,
): FocusGitLabItem {
  return { ...mergeRequest, source: "gitlab" };
}

export function mapToFocusGitLabMergeRequest(
  mr: {
    id: number;
    iid: number;
    title: string;
    projectPath: string;
    webUrl: string;
    authorName: string;
    isDraft: boolean;
    isWip: boolean;
    updatedAt: string;
  },
  rule: FocusGitLabRule,
): FocusGitLabMergeRequest {
  return {
    ...mr,
    externalId: buildGitLabFocusExternalId(mr.projectPath, mr.iid),
    rule,
  };
}

export function isValidJiraFocusExternalId(externalId: string): boolean {
  return (
    externalId.length > 0 &&
    externalId.length <= MAX_JIRA_FOCUS_EXTERNAL_ID_LENGTH &&
    JIRA_ISSUE_KEY_PATTERN.test(externalId)
  );
}

export function isValidGitLabFocusExternalId(externalId: string): boolean {
  if (
    externalId.length === 0 ||
    externalId.length > MAX_GITLAB_FOCUS_EXTERNAL_ID_LENGTH
  ) {
    return false;
  }

  const bangIndex = externalId.lastIndexOf("!");
  if (bangIndex <= 0) {
    return false;
  }

  const projectPath = externalId.slice(0, bangIndex);
  const iid = externalId.slice(bangIndex + 1);
  if (projectPath.length > 512 || !/^\d+$/.test(iid)) {
    return false;
  }

  return Boolean(sanitizeGitLabProjectPath(projectPath));
}

export function isValidFocusExternalId(
  source: string,
  externalId: string,
): boolean {
  if (source === "jira") {
    return isValidJiraFocusExternalId(externalId);
  }
  if (source === "gitlab") {
    return isValidGitLabFocusExternalId(externalId);
  }
  return false;
}

export function isStaleByUpdatedAt(
  updatedAt: string,
  staleDays: number = getStaleReviewDays(),
  now: Date = new Date(),
): boolean {
  const updated = new Date(updatedAt);
  if (Number.isNaN(updated.getTime())) {
    return false;
  }
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - staleDays);
  return updated <= cutoff;
}
