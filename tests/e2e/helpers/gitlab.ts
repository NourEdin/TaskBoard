import { expect, type Page } from "@playwright/test";
import { E2E_GITLAB_MOCK_HEADER } from "@/lib/gitlab/e2e-mock";

/**
 * GitLab E2E mock header — set on Playwright requests via `test.use({ extraHTTPHeaders })`.
 * When present (value `"1"`), server-side GitLab client calls use in-memory fixtures from
 * `lib/gitlab/e2e-mock.ts` instead of the real GitLab API. Ignored in production.
 */
export { E2E_GITLAB_MOCK_HEADER };

export function gitlabSection(page: Page) {
  return page.locator('section[aria-labelledby="gitlab-heading"]');
}

export function gitlabIntegrationsSection(page: Page) {
  return page.locator('section[aria-labelledby="gitlab-integration-heading"]');
}

export async function connectGitLabMock(
  page: Page,
  token = "test-gitlab-token",
) {
  if (!/\/settings\/integrations/.test(page.url())) {
    await page.goto("/settings/integrations");
    await expect(page).toHaveURL("/settings/integrations", { timeout: 15_000 });
  }
  const gitlabIntegrations = gitlabIntegrationsSection(page);
  await gitlabIntegrations
    .getByLabel("GitLab personal access token")
    .fill(token);
  await gitlabIntegrations.getByRole("button", { name: "Save token" }).click();
  await expect(page.getByText("GitLab API token saved.")).toBeVisible({
    timeout: 15_000,
  });
}

export async function connectGitLabMockAndOpenDashboard(
  page: Page,
  token = "test-gitlab-token",
) {
  await connectGitLabMock(page, token);
  await page.goto("/");
}

export function gitlabMappingsSection(page: Page) {
  return page.locator('section[aria-labelledby="kimai-gitlab-mappings-heading"]');
}

export async function saveGitLabKimaiMapping(
  page: Page,
  {
    gitlabProjectPath,
    kimaiProjectName,
    kimaiActivityName,
  }: {
    gitlabProjectPath: string;
    kimaiProjectName: string;
    kimaiActivityName: string;
  },
) {
  await page.goto("/settings/customization");
  await expect(page).toHaveURL("/settings/customization", { timeout: 15_000 });

  const section = gitlabMappingsSection(page);
  const gitlabProjectSelect = section.getByLabel("GitLab project for mapping 1");
  if (!(await gitlabProjectSelect.isVisible())) {
    const addMappingButton = section.getByRole("button", { name: "Add mapping" });
    await expect(addMappingButton).toBeVisible();
    await addMappingButton.click();
    await expect(gitlabProjectSelect).toBeVisible();
  }

  await gitlabProjectSelect.selectOption({ label: gitlabProjectPath });
  await section.getByLabel("Kimai project for mapping 1").selectOption({
    label: kimaiProjectName,
  });
  await section.getByLabel("Kimai activity for mapping 1").selectOption(
    { label: kimaiActivityName },
    { timeout: 15_000 },
  );
  await section.getByRole("button", { name: "Save mappings" }).click();
  await expect(page.getByText("GitLab Kimai mappings saved.")).toBeVisible({
    timeout: 15_000,
  });
}
