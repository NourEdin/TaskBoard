"use client";

import { useEffect, useMemo, useState } from "react";
import { FocusIssueRow } from "@/app/components/focus-issue-row";
import type { FocusJiraIssue } from "@/lib/jira";

type HiddenFocusItem = {
  issue: FocusJiraIssue;
  kind: "hide" | "snooze";
  snoozeUntil: string | null;
};

type FocusCardProps = {
  visibleItems: FocusJiraIssue[];
  hiddenItems: HiddenFocusItem[];
};

type FocusSubsectionProps = {
  title: string;
  items: FocusJiraIssue[];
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
        {items.map((issue) => (
          <FocusIssueRow key={issue.key} issue={issue} mode="active" />
        ))}
      </ul>
    </section>
  );
}

export function FocusCard({
  visibleItems,
  hiddenItems,
}: FocusCardProps) {
  const [activeTab, setActiveTab] = useState<"priority" | "hidden">("priority");
  const hiddenCount = hiddenItems.length;
  const { myTasks, needFollowUp } = useMemo(() => {
    const myTasks: FocusJiraIssue[] = [];
    const needFollowUp: FocusJiraIssue[] = [];

    for (const issue of visibleItems) {
      if (issue.rule === "in_progress") {
        myTasks.push(issue);
      } else {
        needFollowUp.push(issue);
      }
    }

    return { myTasks, needFollowUp };
  }, [visibleItems]);

  useEffect(() => {
    if (hiddenCount === 0 && activeTab === "hidden") {
      setActiveTab("priority");
    }
  }, [activeTab, hiddenCount]);

  return (
    <div className="mt-2 rounded-2xl border border-border bg-card">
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
          {hiddenItems.map((item) => (
            <FocusIssueRow
              key={item.issue.key}
              issue={item.issue}
              mode="hidden"
              dismissalKind={item.kind}
              snoozeUntil={item.snoozeUntil}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
