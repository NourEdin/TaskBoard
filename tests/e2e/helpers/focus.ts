import { expect, type Page } from "@playwright/test";

export function focusSection(page: Page) {
  return page.locator('section[aria-labelledby="focus-heading"]');
}

export function jiraSection(page: Page) {
  return page.locator('section[aria-labelledby="jira-heading"]');
}

export function gitlabSection(page: Page) {
  return page.locator('section[aria-labelledby="gitlab-heading"]');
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

export async function expectFocusMrVisible(page: Page, reference: string) {
  await expect(
    focusSection(page).getByRole("link", { name: reference }),
  ).toBeVisible();
}

export async function expectFocusMrHidden(page: Page, reference: string) {
  await expect(
    focusSection(page).getByRole("link", { name: reference }),
  ).not.toBeVisible();
}
