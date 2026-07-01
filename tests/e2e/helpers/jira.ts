import { expect, type Page } from "@playwright/test";

export function jiraIntegrationsSection(page: Page) {
  return page.locator('section[aria-labelledby="jira-integration-heading"]');
}

export async function connectJiraMock(
  page: Page,
  token = "test-jira-token",
) {
  if (!/\/settings\/integrations/.test(page.url())) {
    await page.goto("/settings/integrations");
    await expect(page).toHaveURL("/settings/integrations", { timeout: 15_000 });
  }
  const jiraIntegrations = jiraIntegrationsSection(page);
  await jiraIntegrations.getByLabel("Jira API token").fill(token);
  await jiraIntegrations.getByRole("button", { name: "Save token" }).click();
  await expect(page.getByText("Jira API token saved.")).toBeVisible({
    timeout: 15_000,
  });
}

export async function connectJiraMockAndOpenDashboard(
  page: Page,
  token = "test-jira-token",
) {
  await connectJiraMock(page, token);
  await page.goto("/");
}

export async function saveWaitingColumns(
  page: Page,
  selections: Array<{ projectKey: string; statusName: string }>,
) {
  await page.goto("/settings/customization");
  await expect(page).toHaveURL("/settings/customization", { timeout: 15_000 });

  for (const { projectKey, statusName } of selections) {
    await page
      .locator(`input[value="${projectKey}|${statusName}"]`)
      .setChecked(true);
  }

  await page.getByRole("button", { name: "Save waiting columns" }).click();
  await expect(page.getByText("Waiting columns saved.")).toBeVisible();
}
