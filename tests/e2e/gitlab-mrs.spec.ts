import { expect, test } from "@playwright/test";
import {
  openProfileMenu,
  registerUser,
  uniqueEmail,
} from "./helpers/auth";
import { jiraSection } from "./helpers/focus";
import {
  connectGitLabMock,
  connectGitLabMockAndOpenDashboard,
  E2E_GITLAB_MOCK_HEADER,
  gitlabIntegrationsSection,
  gitlabSection,
  saveGitLabKimaiMapping,
} from "./helpers/gitlab";
import {
  connectKimaiAndGitLabMockAndOpenDashboard,
  connectKimaiAndJiraMock,
  E2E_KIMAI_MOCK_HEADER,
  fillAndConfirmKimaiStartModal,
  saveKimaiMapping,
  stopActiveTimerIfPresent,
} from "./helpers/kimai";
import { E2E_JIRA_MOCK_HEADER } from "@/lib/jira";

// E2E uses server-side GitLab fixtures when E2E_GITLAB_MOCK_HEADER is present.
test.describe("gitlab mrs", () => {
  test.use({
    extraHTTPHeaders: { [E2E_GITLAB_MOCK_HEADER]: "1" },
  });

  test("redirects unauthenticated visitors from integrations settings", async ({
    page,
  }) => {
    await page.goto("/settings/integrations");
    await expect(page).toHaveURL("/login");
  });

  test("shows connect prompt when no token is saved", async ({ page }) => {
    const email = uniqueEmail("gitlab-empty");
    await registerUser(page, email);

    await expect(page.getByRole("heading", { name: "GitLab" })).toBeVisible();
    await expect(
      gitlabSection(page).getByText(
        "Connect GitLab to see merge requests pending my review or created by me.",
      ),
    ).toBeVisible();
    await expect(
      gitlabSection(page).getByRole("link", { name: "Add my API token" }),
    ).toBeVisible();
  });

  test("saves token and lists mocked merge requests on dashboard", async ({
    page,
  }) => {
    const email = uniqueEmail("gitlab-list");
    await registerUser(page, email);

    await connectGitLabMock(page);
    await page.goto("/");
    const gitlab = gitlabSection(page);

    await expect(
      gitlab.getByRole("link", { name: "rtg/app!101" }),
    ).toBeVisible();
    await expect(
      gitlab.getByText("Add GitLab section to dashboard"),
    ).toBeVisible();
    await expect(page.getByLabel("Search GitLab merge requests")).toBeVisible();

    const baseUrl = (process.env.GITLAB_BASE_URL ?? "https://gitlab.com").replace(
      /\/$/,
      "",
    );
    const mrLink = gitlab.getByRole("link", { name: "rtg/app!101" });
    await expect(mrLink).toHaveAttribute(
      "href",
      `${baseUrl}/rtg/app/-/merge_requests/101`,
    );
    await expect(mrLink).toHaveAttribute("target", "_blank");
    await expect(mrLink).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("test connection shows GitLab username after saving token", async ({
    page,
  }) => {
    const email = uniqueEmail("gitlab-test-conn");
    await registerUser(page, email);
    await connectGitLabMock(page);

    const gitlabIntegrations = gitlabIntegrationsSection(page);
    await gitlabIntegrations
      .getByRole("button", { name: "Test connection" })
      .click();

    await expect(
      page.getByText(
        "Connected as E2E GitLab User (@e2e-gitlab). Token can read merge requests.",
      ),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("search narrows mocked merge requests", async ({ page }) => {
    const email = uniqueEmail("gitlab-search");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);
    const gitlab = gitlabSection(page);

    const search = gitlab.getByLabel("Search GitLab merge requests");
    await search.fill("rtg/app!42");
    await expect(search).toHaveValue("rtg/app!42");
    await gitlab.getByRole("button", { name: "Search", exact: true }).click();

    await expect(page).toHaveURL(/gitlabSearch=rtg%2Fapp%2142/);
    await expect(gitlab.getByText("Kimai mapping for GitLab projects")).toBeVisible();
    await expect(
      gitlab.getByText("Add GitLab section to dashboard"),
    ).not.toBeVisible();
  });

  test("search matches project path substrings", async ({ page }) => {
    const email = uniqueEmail("gitlab-search-path");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);
    const gitlab = gitlabSection(page);

    await gitlab.getByLabel("Search GitLab merge requests").fill("infra");
    await gitlab.getByRole("button", { name: "Search", exact: true }).click();

    await expect(page).toHaveURL(/gitlabSearch=infra/);
    await expect(gitlab.getByText("Rotate deploy credentials")).toBeVisible();
    await expect(gitlab.getByText("Fix deploy pipeline timeout")).toBeVisible();
    await expect(
      gitlab.getByText("Add GitLab section to dashboard"),
    ).not.toBeVisible();
  });

  test("queue filter reduces mocked list", async ({ page }) => {
    const email = uniqueEmail("gitlab-queue");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);
    const gitlab = gitlabSection(page);

    await page.locator("#gitlab-filter-queue").selectOption("author");

    await expect(page).toHaveURL(/gitlabQueue=author/);
    await expect(gitlab.getByText("Fix deploy pipeline timeout")).toBeVisible();
    await expect(
      gitlab.getByText("Add GitLab section to dashboard"),
    ).not.toBeVisible();
  });

  test("project filter reduces mocked list", async ({ page }) => {
    const email = uniqueEmail("gitlab-project");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);
    const gitlab = gitlabSection(page);

    await page.locator("#gitlab-filter-project").selectOption("ops/infra");

    await expect(page).toHaveURL(/gitlabProject=ops%2Finfra/);
    await expect(gitlab.getByText("Rotate deploy credentials")).toBeVisible();
    await expect(
      gitlab.getByText("Add GitLab section to dashboard"),
    ).not.toBeVisible();
  });

  test("sort changes update URL params", async ({ page }) => {
    const email = uniqueEmail("gitlab-sort");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);

    await page.locator("#gitlab-sort-field").selectOption("title");
    await page.locator("#gitlab-sort-order").selectOption("asc");

    await expect(page).toHaveURL(/gitlabSort=title/);
    await expect(page).toHaveURL(/gitlabOrder=asc/);
  });

  test("excludes draft merge requests from default list", async ({ page }) => {
    const email = uniqueEmail("gitlab-drafts");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);
    const gitlab = gitlabSection(page);

    await expect(
      gitlab.getByText("WIP: refactor MR list toolbar"),
    ).not.toBeVisible();
    await expect(gitlab.getByText("Draft hero section copy")).not.toBeVisible();
  });

  test("load more appends the next batch of mocked merge requests", async ({
    page,
  }) => {
    const email = uniqueEmail("gitlab-load-more");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);
    const gitlab = gitlabSection(page);

    await expect(gitlab.getByText("40 MRs · 25 visible")).toBeVisible();
    await gitlab.getByRole("button", { name: "Load more" }).click();

    await expect(gitlab.getByText("40 MRs · 40 visible")).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      gitlab.getByRole("button", { name: "Load more" }),
    ).not.toBeVisible();
  });

  test("isolates GitLab state between users", async ({ page }) => {
    const emailA = uniqueEmail("gitlab-a");
    const emailB = uniqueEmail("gitlab-b");

    await registerUser(page, emailA);
    await connectGitLabMock(page, "user-a-gitlab-token");
    await page.goto("/");
    await expect(
      gitlabSection(page).getByText("Add GitLab section to dashboard"),
    ).toBeVisible();

    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await registerUser(page, emailB);
    await expect(
      gitlabSection(page).getByText(
        "Connect GitLab to see merge requests pending my review or created by me.",
      ),
    ).toBeVisible();
    await expect(
      gitlabSection(page).getByText("Add GitLab section to dashboard"),
    ).not.toBeVisible();
  });
});

test.describe("gitlab kimai timer", () => {
  test.describe.configure({ timeout: 60_000 });

  test.use({
    extraHTTPHeaders: {
      [E2E_GITLAB_MOCK_HEADER]: "1",
      [E2E_KIMAI_MOCK_HEADER]: "1",
    },
  });

  test("starts and stops timer from GitLab row with saved mapping", async ({
    page,
  }) => {
    const email = uniqueEmail("gitlab-kimai-start");
    await registerUser(page, email);

    await connectKimaiAndGitLabMockAndOpenDashboard(page);
    await saveGitLabKimaiMapping(page, {
      gitlabProjectPath: "rtg/app",
      kimaiProjectName: "Internal",
      kimaiActivityName: "Development",
    });

    await page.goto("/");
    await stopActiveTimerIfPresent(page);

    const gitlab = gitlabSection(page);
    await expect(
      gitlab.getByRole("link", { name: "rtg/app!101" }),
    ).toBeVisible({ timeout: 15_000 });
    await gitlab
      .getByRole("button", {
        name: "Start timer for Add GitLab section to dashboard",
      })
      .click();

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "Add GitLab section to dashboard",
    );
    await expect(
      gitlab.getByRole("button", {
        name: "Stop timer for Add GitLab section to dashboard",
      }),
    ).toBeEnabled({ timeout: 15_000 });
    await gitlab
      .getByRole("button", {
        name: "Stop timer for Add GitLab section to dashboard",
      })
      .click();

    await expect(page.getByTestId("active-timer-banner")).not.toBeVisible();
    await expect(
      gitlab.getByRole("button", {
        name: "Start timer for Add GitLab section to dashboard",
      }),
    ).toBeVisible();
  });

  test("opens modal for GitLab row without mapping and can remember mapping", async ({
    page,
  }) => {
    const email = uniqueEmail("gitlab-kimai-modal");
    await registerUser(page, email);
    await connectKimaiAndGitLabMockAndOpenDashboard(page);

    const gitlab = gitlabSection(page);
    await expect(
      gitlab.getByRole("link", { name: "rtg/app!101" }),
    ).toBeVisible({ timeout: 15_000 });
    await gitlab
      .getByRole("button", {
        name: "Start timer for Add GitLab section to dashboard",
      })
      .click();

    await fillAndConfirmKimaiStartModal(page, {
      remember: true,
      rememberFor: "gitlab",
    });

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "Add GitLab section to dashboard",
    );

    await stopActiveTimerIfPresent(page);
    await gitlab
      .getByRole("button", {
        name: "Start timer for Add GitLab section to dashboard",
      })
      .click();

    await expect(page.getByRole("dialog", { name: "Start timer" })).not.toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).toBeVisible({
      timeout: 15_000,
    });
  });
});

test.describe("gitlab jira kimai regression", () => {
  test.describe.configure({ timeout: 60_000 });

  test.use({
    extraHTTPHeaders: {
      [E2E_GITLAB_MOCK_HEADER]: "1",
      [E2E_KIMAI_MOCK_HEADER]: "1",
      [E2E_JIRA_MOCK_HEADER]: "1",
    },
  });

  test("Jira Kimai mapping still resolves after GitLab source migration", async ({
    page,
  }) => {
    const email = uniqueEmail("gitlab-jira-regression");
    await registerUser(page, email);

    await connectKimaiAndJiraMock(page);
    await connectGitLabMock(page);
    await saveKimaiMapping(page, {
      jiraProjectLabel: "RTG (RTG)",
      kimaiProjectName: "Internal",
      kimaiActivityName: "Development",
    });

    await page.goto("/");
    await stopActiveTimerIfPresent(page);

    const jira = jiraSection(page);
    await expect(jira.getByRole("link", { name: "RTG-42" })).toBeVisible({
      timeout: 15_000,
    });
    await jira
      .getByRole("button", { name: "Start timer for Mock assigned issue" })
      .click();

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "Mock assigned issue",
    );
    await expect(
      jira.getByRole("button", { name: "Stop timer for Mock assigned issue" }),
    ).toBeEnabled({ timeout: 15_000 });
  });
});
