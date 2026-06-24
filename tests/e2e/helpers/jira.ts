import { expect, type Page } from "@playwright/test";
import { openProfileMenu } from "./auth";

export async function connectJiraMock(
  page: Page,
  token = "test-jira-token",
) {
  await openProfileMenu(page);
  await page.getByRole("menuitem", { name: "Integrations" }).click();
  await page.getByLabel("Jira API token").fill(token);
  await page.getByRole("button", { name: "Save token" }).click();
  await expect(page.getByText("Jira API token saved.")).toBeVisible();
}

export async function connectJiraMockAndOpenDashboard(
  page: Page,
  token = "test-jira-token",
) {
  await connectJiraMock(page, token);
  await page.goto("/");
}
