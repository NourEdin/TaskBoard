import { expect, test } from "@playwright/test";
import { registerUser, uniqueEmail } from "./helpers/auth";
import { jiraSection } from "./helpers/focus";
import {
  connectGitLabMock,
  gitlabIntegrationsSection,
  gitlabSection,
} from "./helpers/gitlab";
import { connectJiraMock, jiraIntegrationsSection } from "./helpers/jira";
import {
  connectKimaiMock,
  kimaiIntegrationsSection,
  kimaiSection,
} from "./helpers/kimai";
import {
  E2E_GITLAB_AUTH_FAIL_HEADER,
  E2E_GITLAB_MOCK_HEADER,
} from "@/lib/gitlab/e2e-mock";
import {
  E2E_JIRA_AUTH_FAIL_HEADER,
  E2E_JIRA_MOCK_HEADER,
} from "@/lib/jira";
import {
  E2E_KIMAI_AUTH_FAIL_HEADER,
  E2E_KIMAI_MOCK_HEADER,
} from "@/lib/kimai/e2e-mock";

test.describe("integration token expiry — dashboard auth errors", () => {
  test("jira section shows auth error instead of empty inbox", async ({
    page,
  }) => {
    await page.setExtraHTTPHeaders({
      [E2E_JIRA_MOCK_HEADER]: "1",
      [E2E_JIRA_AUTH_FAIL_HEADER]: "1",
    });

    const email = uniqueEmail("jira-auth-fail");
    await registerUser(page, email);
    await connectJiraMock(page);
    await page.goto("/");

    const jira = jiraSection(page);
    await expect(jira.getByText("Token expired or revoked.")).toBeVisible();
    await expect(
      jira.getByRole("link", { name: "Update it in Integrations" }),
    ).toBeVisible();
    await expect(
      jira.getByText("No open issues assigned to you in Jira."),
    ).not.toBeVisible();
  });

  test("gitlab section shows auth error instead of empty MR list", async ({
    page,
  }) => {
    await page.setExtraHTTPHeaders({
      [E2E_GITLAB_MOCK_HEADER]: "1",
      [E2E_GITLAB_AUTH_FAIL_HEADER]: "1",
    });

    const email = uniqueEmail("gitlab-auth-fail");
    await registerUser(page, email);
    await connectGitLabMock(page);
    await page.goto("/");

    const gitlab = gitlabSection(page);
    await expect(gitlab.getByText("Token expired or revoked.")).toBeVisible();
    await expect(
      gitlab.getByRole("link", { name: "Update it in Integrations" }),
    ).toBeVisible();
    await expect(
      gitlab.getByText(
        "No open merge requests pending my review or created by me.",
      ),
    ).not.toBeVisible();
  });

  test("kimai section shows auth error instead of empty timesheets", async ({
    page,
  }) => {
    await page.setExtraHTTPHeaders({
      [E2E_KIMAI_MOCK_HEADER]: "1",
      [E2E_KIMAI_AUTH_FAIL_HEADER]: "1",
    });

    const email = uniqueEmail("kimai-auth-fail");
    await registerUser(page, email);
    await connectKimaiMock(page);
    await page.goto("/");

    const kimai = kimaiSection(page);
    await expect(kimai.getByText("Token expired or revoked.")).toBeVisible();
    await expect(
      kimai.getByRole("link", { name: "Update it in Integrations" }),
    ).toBeVisible();
    await expect(
      kimai.getByText("No recent timesheet entries in Kimai."),
    ).not.toBeVisible();
  });
});

test.describe("integration token expiry — test connection", () => {
  test.use({
    extraHTTPHeaders: {
      [E2E_JIRA_MOCK_HEADER]: "1",
      [E2E_GITLAB_MOCK_HEADER]: "1",
      [E2E_KIMAI_MOCK_HEADER]: "1",
    },
  });

  test("jira test connection success and auth failure", async ({ page }) => {
    const email = uniqueEmail("jira-test-conn");
    await registerUser(page, email);
    await connectJiraMock(page);

    const jiraIntegrations = jiraIntegrationsSection(page);
    await jiraIntegrations
      .getByRole("button", { name: "Test connection" })
      .click();
    await expect(
      page.getByText("Connected as E2E Jira User. Token can read assigned issues."),
    ).toBeVisible({ timeout: 15_000 });

    await page.setExtraHTTPHeaders({
      [E2E_JIRA_MOCK_HEADER]: "1",
      [E2E_JIRA_AUTH_FAIL_HEADER]: "1",
      [E2E_GITLAB_MOCK_HEADER]: "1",
      [E2E_KIMAI_MOCK_HEADER]: "1",
    });
    await page.reload();
    await jiraIntegrations
      .getByRole("button", { name: "Test connection" })
      .click();
    await expect(
      page.getByText(
        "Jira rejected the credentials. Check your API token and email.",
      ),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("kimai test connection success and auth failure", async ({ page }) => {
    const email = uniqueEmail("kimai-test-conn");
    await registerUser(page, email);
    await connectKimaiMock(page);

    const kimaiIntegrations = kimaiIntegrationsSection(page);
    await kimaiIntegrations
      .getByRole("button", { name: "Test connection" })
      .click();
    await expect(
      page.getByText(
        "Connected as E2E Kimai User (@e2e-kimai). Token can read timesheets.",
      ),
    ).toBeVisible({ timeout: 15_000 });

    await page.setExtraHTTPHeaders({
      [E2E_JIRA_MOCK_HEADER]: "1",
      [E2E_GITLAB_MOCK_HEADER]: "1",
      [E2E_KIMAI_MOCK_HEADER]: "1",
      [E2E_KIMAI_AUTH_FAIL_HEADER]: "1",
    });
    await page.reload();
    await kimaiIntegrations
      .getByRole("button", { name: "Test connection" })
      .click();
    await expect(
      page.getByText(
        "Kimai rejected the API token. Check your token in Integrations.",
      ),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("gitlab test connection still works", async ({ page }) => {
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
});
