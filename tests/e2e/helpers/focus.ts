import { expect, type Page } from "@playwright/test";

export function focusSection(page: Page) {
  return page.locator('section[aria-labelledby="focus-heading"]');
}

export function jiraSection(page: Page) {
  return page.locator('section[aria-labelledby="jira-heading"]');
}

export async function expectFocusIssueVisible(page: Page, issueKey: string) {
  await expect(
    focusSection(page).getByRole("link", { name: issueKey }),
  ).toBeVisible();
}

export async function expectFocusIssueHidden(page: Page, issueKey: string) {
  await expect(
    focusSection(page).getByRole("link", { name: issueKey }),
  ).not.toBeVisible();
}
