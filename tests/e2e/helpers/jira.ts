import { expect, type Page } from "@playwright/test";
import { openProfileMenu } from "./auth";

export async function connectJiraMock(
  page: Page,
  token = "test-jira-token",
) {
  await openProfileMenu(page);
  const integrationsLink = page.getByRole("menuitem", { name: "Integrations" });
  await expect(integrationsLink).toBeVisible();
  await integrationsLink.click({ noWaitAfter: true });
  await expect(page).toHaveURL("/settings/integrations", { timeout: 15_000 });
  await page.getByLabel("Jira API token").fill(token);
  await page.getByRole("button", { name: "Save token" }).click();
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
  await openProfileMenu(page);
  const customizationLink = page.getByRole("menuitem", { name: "Customization" });
  await expect(customizationLink).toBeVisible();
  await customizationLink.click({ noWaitAfter: true });
  await expect(page).toHaveURL("/settings/customization", { timeout: 15_000 });

  for (const { projectKey, statusName } of selections) {
    await page
      .locator(`input[value="${projectKey}|${statusName}"]`)
      .setChecked(true);
  }

  await page.getByRole("button", { name: "Save waiting columns" }).click();
  await expect(page.getByText("Waiting columns saved.")).toBeVisible();
}
