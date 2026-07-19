import { describe, expect, it, vi } from "vitest";
import {
  buildGitLabFocusExternalId,
  compareFocusItems,
  getFocusExternalId,
  getFocusUpdatedAt,
  getStaleReviewDays,
  isFocusMyTasksRule,
  isFocusNeedFollowUpRule,
  isStaleByUpdatedAt,
  isValidFocusExternalId,
  isValidGitLabFocusExternalId,
  isValidJiraFocusExternalId,
  mapToFocusGitLabMergeRequest,
  sortFocusItems,
  toFocusGitLabItem,
  toFocusJiraItem,
  type FocusGitLabMergeRequest,
  type FocusItem,
} from "@/lib/focus";
import type { FocusJiraIssue } from "@/lib/jira";

const jiraIssue: FocusJiraIssue = {
  key: "RTG-42",
  summary: "In progress task",
  project: "RTG",
  status: "In Progress",
  priority: "High",
  url: "https://jira.example/browse/RTG-42",
  updated: "2026-07-10T10:00:00.000Z",
  rule: "in_progress",
};

const staleJiraIssue: FocusJiraIssue = {
  ...jiraIssue,
  key: "WEB-5",
  summary: "Stale waiting review",
  project: "WEB",
  updated: "2026-07-01T10:00:00.000Z",
  rule: "stale_waiting",
};

const gitLabMrBase = {
  id: 1001,
  iid: 42,
  title: "Add focus rules",
  projectPath: "rtg/app",
  webUrl: "https://gitlab.example/rtg/app/-/merge_requests/42",
  authorName: "Dev User",
  isDraft: false,
  isWip: false,
  updatedAt: "2026-07-11T12:00:00.000Z",
};

const reviewerMr: FocusGitLabMergeRequest = mapToFocusGitLabMergeRequest(
  gitLabMrBase,
  "reviewer",
);

const staleOwnedMr: FocusGitLabMergeRequest = mapToFocusGitLabMergeRequest(
  {
    ...gitLabMrBase,
    iid: 7,
    title: "Stale owned MR",
    updatedAt: "2026-07-01T08:00:00.000Z",
  },
  "stale_owned_awaiting",
);

describe("buildGitLabFocusExternalId", () => {
  it("formats project path and iid", () => {
    expect(buildGitLabFocusExternalId("rtg/app", 42)).toBe("rtg/app!42");
  });
});

describe("mapToFocusGitLabMergeRequest", () => {
  it("adds stable externalId and rule", () => {
    expect(reviewerMr).toMatchObject({
      externalId: "rtg/app!42",
      rule: "reviewer",
    });
  });
});

describe("FocusItem helpers", () => {
  const jiraItem = toFocusJiraItem(jiraIssue);
  const gitLabItem = toFocusGitLabItem(reviewerMr);

  it("getFocusExternalId returns Jira key or GitLab composite id", () => {
    expect(getFocusExternalId(jiraItem)).toBe("RTG-42");
    expect(getFocusExternalId(gitLabItem)).toBe("rtg/app!42");
  });

  it("getFocusUpdatedAt returns source-specific timestamp field", () => {
    expect(getFocusUpdatedAt(jiraItem)).toBe("2026-07-10T10:00:00.000Z");
    expect(getFocusUpdatedAt(gitLabItem)).toBe("2026-07-11T12:00:00.000Z");
  });

  it("classifies My tasks rules per source", () => {
    expect(isFocusMyTasksRule(jiraItem)).toBe(true);
    expect(isFocusMyTasksRule(gitLabItem)).toBe(true);
    expect(isFocusMyTasksRule(toFocusJiraItem(staleJiraIssue))).toBe(false);
    expect(isFocusMyTasksRule(toFocusGitLabItem(staleOwnedMr))).toBe(false);
  });

  it("classifies Need follow-up rules per source", () => {
    expect(isFocusNeedFollowUpRule(toFocusJiraItem(staleJiraIssue))).toBe(
      true,
    );
    expect(isFocusNeedFollowUpRule(toFocusGitLabItem(staleOwnedMr))).toBe(
      true,
    );
    expect(isFocusNeedFollowUpRule(jiraItem)).toBe(false);
    expect(isFocusNeedFollowUpRule(gitLabItem)).toBe(false);
  });
});

describe("sortFocusItems", () => {
  it("orders mixed Jira and GitLab items by updated DESC", () => {
    const items: FocusItem[] = [
      toFocusJiraItem(staleJiraIssue),
      toFocusGitLabItem(reviewerMr),
      toFocusJiraItem(jiraIssue),
      toFocusGitLabItem(staleOwnedMr),
    ];

    const sorted = sortFocusItems(items);

    expect(sorted.map(getFocusExternalId)).toEqual([
      "rtg/app!42",
      "RTG-42",
      "WEB-5",
      "rtg/app!7",
    ]);
  });

  it("compareFocusItems is consistent with sort order", () => {
    const newer = toFocusGitLabItem(reviewerMr);
    const older = toFocusJiraItem(staleJiraIssue);
    expect(compareFocusItems(newer, older)).toBeLessThan(0);
    expect(compareFocusItems(older, newer)).toBeGreaterThan(0);
  });
});

describe("isStaleByUpdatedAt", () => {
  const now = new Date("2026-07-12T12:00:00.000Z");

  it("returns true when updatedAt is older than staleDays", () => {
    expect(
      isStaleByUpdatedAt("2026-07-08T12:00:00.000Z", 3, now),
    ).toBe(true);
  });

  it("returns false when updatedAt is within staleDays", () => {
    expect(
      isStaleByUpdatedAt("2026-07-11T12:00:00.000Z", 3, now),
    ).toBe(false);
  });

  it("returns false for invalid timestamps", () => {
    expect(isStaleByUpdatedAt("not-a-date", 3, now)).toBe(false);
  });
});

describe("getStaleReviewDays re-export", () => {
  it("reuses STALE_REVIEW_DAYS from Jira config (default 3)", () => {
    vi.stubEnv("STALE_REVIEW_DAYS", "");
    expect(getStaleReviewDays()).toBe(3);
  });

  it("honors STALE_REVIEW_DAYS env override for GitLab stale filter", () => {
    vi.stubEnv("STALE_REVIEW_DAYS", "5");
    expect(getStaleReviewDays()).toBe(5);
  });
});

describe("isValidFocusExternalId", () => {
  it("accepts valid Jira issue keys", () => {
    expect(isValidJiraFocusExternalId("RTG-42")).toBe(true);
    expect(isValidFocusExternalId("jira", "RTG-42")).toBe(true);
  });

  it("rejects invalid Jira issue keys", () => {
    expect(isValidJiraFocusExternalId("rtg-42")).toBe(false);
    expect(isValidJiraFocusExternalId("")).toBe(false);
  });

  it("accepts valid GitLab composite ids", () => {
    expect(isValidGitLabFocusExternalId("rtg/app!42")).toBe(true);
    expect(isValidFocusExternalId("gitlab", "rtg/app!42")).toBe(true);
  });

  it("rejects malformed GitLab composite ids", () => {
    expect(isValidGitLabFocusExternalId("rtg/app!")).toBe(false);
    expect(isValidGitLabFocusExternalId("!42")).toBe(false);
    expect(isValidGitLabFocusExternalId("rtg/app!abc")).toBe(false);
    expect(isValidFocusExternalId("gitlab", "bad")).toBe(false);
  });

  it("accepts GitLab paths up to 512 chars", () => {
    const path = "a".repeat(512);
    expect(isValidGitLabFocusExternalId(`${path}!99`)).toBe(true);
  });

  it("rejects GitLab composite ids over 520 chars", () => {
    const path = "a".repeat(513);
    expect(isValidGitLabFocusExternalId(`${path}!99`)).toBe(false);
  });
});
