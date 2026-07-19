"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FocusGitLabMrRow } from "@/app/components/focus-gitlab-mr-row";
import { FocusIssueRow } from "@/app/components/focus-issue-row";
import {
  getFocusExternalId,
  isFocusMyTasksRule,
  isFocusNeedFollowUpRule,
  sortFocusItems,
  type FocusItem,
} from "@/lib/focus";

type HiddenFocusItem = {
  item: FocusItem;
  kind: "hide" | "snooze";
  snoozeUntil: string | null;
};

type FocusCardProps = {
  visibleItems: FocusItem[];
  hiddenItems: HiddenFocusItem[];
  jiraError?: string | null;
  gitlabError?: string | null;
  showJiraConnectCopy?: boolean;
  showGitLabConnectCopy?: boolean;
};

type FocusSubsectionProps = {
  title: string;
  items: FocusItem[];
  withTopBorder?: boolean;
};

function FocusSubsection({
  title,
  items,
  withTopBorder = false,
}: FocusSubsectionProps) {
  const headingId = title.toLowerCase().replace(/\s+/g, "-");

  return (
    <section
      aria-labelledby={headingId}
      className={withTopBorder ? "border-t border-border" : undefined}
    >
      <h3
        id={headingId}
        className="px-3 pb-1 pt-3 font-display text-sm font-semibold tracking-tight text-foreground"
      >
        {title}
      </h3>
      <ul className="divide-y divide-border">
        {items.map((item) =>
          item.source === "jira" ? (
            <FocusIssueRow
              key={getFocusExternalId(item)}
              issue={item}
              mode="active"
            />
          ) : (
            <FocusGitLabMrRow
              key={getFocusExternalId(item)}
              mergeRequest={item}
              mode="active"
            />
          ),
        )}
      </ul>
    </section>
  );
}

export function FocusCard({
  visibleItems,
  hiddenItems,
  jiraError = null,
  gitlabError = null,
  showJiraConnectCopy = false,
  showGitLabConnectCopy = false,
}: FocusCardProps) {
  const [activeTab, setActiveTab] = useState<"priority" | "hidden">("priority");
  const hiddenCount = hiddenItems.length;
  const { myTasks, needFollowUp } = useMemo(() => {
    const myTasks = sortFocusItems(
      visibleItems.filter((item) => isFocusMyTasksRule(item)),
    );
    const needFollowUp = sortFocusItems(
      visibleItems.filter((item) => isFocusNeedFollowUpRule(item)),
    );

    return { myTasks, needFollowUp };
  }, [visibleItems]);

  useEffect(() => {
    if (hiddenCount === 0 && activeTab === "hidden") {
      setActiveTab("priority");
    }
  }, [activeTab, hiddenCount]);

  const hasInlineMessages =
    Boolean(jiraError) ||
    Boolean(gitlabError) ||
    showJiraConnectCopy ||
    showGitLabConnectCopy;

  return (
    <div className="mt-2 rounded-2xl border border-border bg-card">
      {hasInlineMessages ? (
        <div className="space-y-1 border-b border-border px-3 py-3 text-sm">
          {jiraError ? (
            <p className="text-destructive" role="alert">
              {jiraError}
            </p>
          ) : null}
          {gitlabError ? (
            <p className="text-destructive" role="alert">
              {gitlabError}
            </p>
          ) : null}
          {showJiraConnectCopy ? (
            <p className="text-muted-foreground">
              Connect Jira to include issues in your focus list.{" "}
              <Link
                href="/settings/integrations"
                className="font-medium text-primary hover:underline"
              >
                Add your API token
              </Link>
              .
            </p>
          ) : null}
          {showGitLabConnectCopy ? (
            <p className="text-muted-foreground">
              Connect GitLab to include merge requests in your focus list.{" "}
              <Link
                href="/settings/integrations"
                className="font-medium text-primary hover:underline"
              >
                Add your API token
              </Link>
              .
            </p>
          ) : null}
        </div>
      ) : null}

      {hiddenCount > 0 ? (
        <div
          className="flex border-b border-border"
          role="tablist"
          aria-label="Focus views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "priority"}
            className={`min-h-9 flex-1 px-3 text-sm font-medium transition-colors ${
              activeTab === "priority"
                ? "border-b-2 border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab("priority")}
          >
            Top Priority
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "hidden"}
            className={`min-h-9 flex-1 px-3 text-sm font-medium transition-colors ${
              activeTab === "hidden"
                ? "border-b-2 border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab("hidden")}
          >
            {hiddenCount} hidden item{hiddenCount === 1 ? "" : "s"}
          </button>
        </div>
      ) : null}

      {activeTab === "priority" ? (
        visibleItems.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {hiddenCount > 0
              ? "No priority items right now. Check hidden items to restore snoozed work."
              : "No open issues match your focus rules right now."}
          </p>
        ) : (
          <div>
            {myTasks.length > 0 ? (
              <FocusSubsection title="My tasks" items={myTasks} />
            ) : null}
            {needFollowUp.length > 0 ? (
              <FocusSubsection
                title="Need follow-up"
                items={needFollowUp}
                withTopBorder={myTasks.length > 0}
              />
            ) : null}
          </div>
        )
      ) : (
        <ul className="divide-y divide-border">
          {hiddenItems.map((item) =>
            item.item.source === "jira" ? (
              <FocusIssueRow
                key={getFocusExternalId(item.item)}
                issue={item.item}
                mode="hidden"
                dismissalKind={item.kind}
                snoozeUntil={item.snoozeUntil}
              />
            ) : (
              <FocusGitLabMrRow
                key={getFocusExternalId(item.item)}
                mergeRequest={item.item}
                mode="hidden"
                dismissalKind={item.kind}
                snoozeUntil={item.snoozeUntil}
              />
            ),
          )}
        </ul>
      )}
    </div>
  );
}
