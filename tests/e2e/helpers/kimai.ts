import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { jiraIntegrationsSection } from "./jira";
import { E2E_KIMAI_MOCK_HEADER } from "@/lib/kimai/e2e-mock";

/**
 * Kimai E2E mock header — set on Playwright requests via `test.use({ extraHTTPHeaders })`.
 * When present (value `"1"`), server-side Kimai client calls use in-memory fixtures from
 * `lib/kimai/e2e-mock.ts` instead of the real Kimai API. Ignored in production.
 *
 * @see E2E_KIMAI_MOCK_HEADER in `@/lib/kimai/e2e-mock`
 */
export { E2E_KIMAI_MOCK_HEADER };

export function kimaiSection(page: Page) {
  return page.locator('section[aria-labelledby="kimai-heading"]');
}

export function kimaiIntegrationsSection(page: Page) {
  return page.locator('section[aria-labelledby="kimai-integration-heading"]');
}

export async function resetKimaiMockState(request: APIRequestContext) {
  const response = await request.post("/api/e2e/kimai/reset", {
    headers: { [E2E_KIMAI_MOCK_HEADER]: "1" },
  });
  expect(response.ok()).toBeTruthy();
}

export async function connectKimaiMock(
  page: Page,
  token = "test-kimai-token",
) {
  await page.goto("/settings/integrations");
  const kimaiIntegrations = kimaiIntegrationsSection(page);
  await kimaiIntegrations.getByLabel("Kimai API token").fill(token);
  await kimaiIntegrations.getByRole("button", { name: "Save token" }).click();
  await expect(page.getByText("Kimai API token saved.")).toBeVisible({
    timeout: 15_000,
  });
}

export async function connectKimaiMockAndOpenDashboard(
  page: Page,
  token = "test-kimai-token",
) {
  await connectKimaiMock(page, token);
  await page.goto("/");
  await stopActiveTimerIfPresent(page);
}

export async function connectKimaiAndJiraMock(
  page: Page,
  kimaiToken = "test-kimai-token",
  jiraToken = "test-jira-token",
) {
  await connectKimaiMock(page, kimaiToken);
  const jiraIntegrations = jiraIntegrationsSection(page);
  await jiraIntegrations.getByLabel("Jira API token").fill(jiraToken);
  await jiraIntegrations.getByRole("button", { name: "Save token" }).click();
  await expect(page.getByText("Jira API token saved.")).toBeVisible({
    timeout: 15_000,
  });
}

export async function connectKimaiAndJiraMockAndOpenDashboard(
  page: Page,
  kimaiToken = "test-kimai-token",
  jiraToken = "test-jira-token",
) {
  await connectKimaiAndJiraMock(page, kimaiToken, jiraToken);
  await page.goto("/");
  await stopActiveTimerIfPresent(page);
}

export async function stopActiveTimerIfPresent(page: Page) {
  const banner = page.getByTestId("active-timer-banner");
  const bannerVisible = await banner
    .waitFor({ state: "visible", timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (!bannerVisible) {
    return;
  }

  await clickActiveTimerStop(page);
}

export async function clickActiveTimerStop(page: Page) {
  const banner = page.getByTestId("active-timer-banner");
  await expect(banner).toBeVisible();
  const stopButton = page.getByTestId("active-timer-stop");
  await expect(stopButton).toBeEnabled({ timeout: 15_000 });
  await stopButton.click();
  await expect(banner).not.toBeVisible({ timeout: 15_000 });
}

export async function saveKimaiMapping(
  page: Page,
  {
    jiraProjectLabel,
    kimaiProjectName,
    kimaiActivityName,
  }: {
    jiraProjectLabel: string;
    kimaiProjectName: string;
    kimaiActivityName: string;
  },
) {
  await page.goto("/settings/customization");
  await expect(page).toHaveURL("/settings/customization", { timeout: 15_000 });

  const section = page.locator(
    'section[aria-labelledby="kimai-jira-mappings-heading"]',
  );
  const jiraProjectSelect = section.getByLabel("Jira project for mapping 1");
  if (!(await jiraProjectSelect.isVisible())) {
    const addMappingButton = section.getByRole("button", { name: "Add mapping" });
    await expect(addMappingButton).toBeVisible();
    await addMappingButton.click();
    await expect(jiraProjectSelect).toBeVisible();
  }

  await jiraProjectSelect.selectOption({
    label: jiraProjectLabel,
  });
  await section.getByLabel("Kimai project for mapping 1").selectOption({
    label: kimaiProjectName,
  });
  await section.getByLabel("Kimai activity for mapping 1").selectOption(
    {
      label: kimaiActivityName,
    },
    { timeout: 15_000 },
  );
  await section.getByRole("button", { name: "Save mappings" }).click();
  await expect(page.getByText("Kimai mappings saved.")).toBeVisible({
    timeout: 15_000,
  });
}

export async function fillAndConfirmKimaiStartModal(
  page: Page,
  {
    projectName = "Internal",
    activityName = "Development",
    remember = false,
    rememberFor = "jira",
  }: {
    projectName?: string;
    activityName?: string;
    remember?: boolean;
    rememberFor?: "jira" | "gitlab";
  } = {},
) {
  const dialog = page.getByRole("dialog", { name: "Start timer" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Kimai project").selectOption({ label: projectName });
  await dialog.getByLabel("Kimai activity").selectOption(
    { label: activityName },
    { timeout: 15_000 },
  );
  if (remember) {
    const rememberLabel =
      rememberFor === "gitlab"
        ? "Remember for this GitLab project"
        : "Remember for this Jira project";
    await page.getByRole("checkbox", { name: rememberLabel }).check();
  }
  await dialog.getByRole("button", { name: "Start timer" }).click();
  await expect(dialog).not.toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("active-timer-banner")).toBeVisible({
    timeout: 15_000,
  });
}

export async function connectKimaiAndGitLabMock(
  page: Page,
  kimaiToken = "test-kimai-token",
  gitlabToken = "test-gitlab-token",
) {
  await connectKimaiMock(page, kimaiToken);
  const gitlabIntegrations = page.locator(
    'section[aria-labelledby="gitlab-integration-heading"]',
  );
  await gitlabIntegrations
    .getByLabel("GitLab personal access token")
    .fill(gitlabToken);
  await gitlabIntegrations.getByRole("button", { name: "Save token" }).click();
  await expect(page.getByText("GitLab API token saved.")).toBeVisible({
    timeout: 15_000,
  });
}

export async function connectKimaiAndGitLabMockAndOpenDashboard(
  page: Page,
  kimaiToken = "test-kimai-token",
  gitlabToken = "test-gitlab-token",
) {
  await connectKimaiAndGitLabMock(page, kimaiToken, gitlabToken);
  await page.goto("/");
  await stopActiveTimerIfPresent(page);
}
