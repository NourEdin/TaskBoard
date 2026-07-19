import { expect, test } from "@playwright/test";
import {
  openProfileMenu,
  registerUser,
  uniqueEmail,
} from "./helpers/auth";
import {
  expectFocusIssueHidden,
  expectFocusIssueVisible,
  expectFocusMrHidden,
  expectFocusMrVisible,
  focusSection,
  gitlabSection,
  jiraSection,
} from "./helpers/focus";
import {
  connectGitLabMock,
  connectGitLabMockAndOpenDashboard,
  E2E_GITLAB_MOCK_HEADER,
  saveGitLabKimaiMapping,
} from "./helpers/gitlab";
import {
  connectJiraMock,
  connectJiraMockAndOpenDashboard,
  saveWaitingColumns,
} from "./helpers/jira";
import {
  connectKimaiAndGitLabMockAndOpenDashboard,
  fillAndConfirmKimaiStartModal,
  stopActiveTimerIfPresent,
} from "./helpers/kimai";
import {
  E2E_JIRA_MOCK_HEADER,
  E2E_SNOOZE_PAST_HEADER,
} from "@/lib/jira";
import { E2E_KIMAI_MOCK_HEADER } from "@/lib/kimai/e2e-mock";

const FOCUS_REVIEWER_MR = "rtg/focus!601";
const FOCUS_STALE_OWNED_MR = "rtg/focus!602";
const FOCUS_RECENT_OWNED_MR = "rtg/focus!603";

test.describe("focus priority gitlab", () => {
  test.use({
    extraHTTPHeaders: { [E2E_GITLAB_MOCK_HEADER]: "1" },
  });

  test("shows GitLab-only focus items and muted Jira connect copy", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-gitlab-only");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);

    const section = focusSection(page);
    await expect(section.getByText("Connect Jira to include issues")).toBeVisible();
    await expect(section.getByRole("heading", { name: "My tasks" })).toBeVisible();
    await expectFocusMrVisible(page, FOCUS_REVIEWER_MR);
    await expect(
      section.getByRole("link", { name: FOCUS_REVIEWER_MR }).locator("xpath=ancestor::li[1]"),
    ).toHaveClass(/border-l-primary/);
    await expect(section.getByRole("heading", { name: "Need follow-up" })).toBeVisible();
    await expectFocusMrVisible(page, FOCUS_STALE_OWNED_MR);
    await expectFocusMrHidden(page, FOCUS_RECENT_OWNED_MR);
  });

  test("hides a GitLab focus item and keeps it in the GitLab inbox", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-gitlab-hide");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);

    await focusSection(page)
      .getByRole("button", { name: `Hide ${FOCUS_REVIEWER_MR} from focus` })
      .click();

    await expectFocusMrHidden(page, FOCUS_REVIEWER_MR);
    await expect(focusSection(page).getByRole("tab", { name: "1 hidden item" })).toBeVisible();
    await expect(gitlabSection(page).getByRole("link", { name: FOCUS_REVIEWER_MR })).toBeVisible();
    await expect(
      gitlabSection(page)
        .getByRole("link", { name: FOCUS_REVIEWER_MR })
        .locator("xpath=ancestor::li[1]"),
    ).not.toHaveClass(/border-l-primary/);
  });

  test("restores a hidden GitLab focus item from the hidden tab", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-gitlab-restore");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);

    await focusSection(page)
      .getByRole("button", { name: `Hide ${FOCUS_REVIEWER_MR} from focus` })
      .click();
    await focusSection(page).getByRole("tab", { name: "1 hidden item" }).click();
    await focusSection(page)
      .getByRole("button", { name: `Restore ${FOCUS_REVIEWER_MR} to focus` })
      .click();

    await expectFocusMrVisible(page, FOCUS_REVIEWER_MR);
    await expect(
      focusSection(page).getByRole("tab", { name: /hidden item/ }),
    ).not.toBeVisible();
  });

  test("snoozes a GitLab focus item until the hidden tab", async ({ page }) => {
    const email = uniqueEmail("focus-gitlab-snooze");
    await registerUser(page, email);
    await connectGitLabMockAndOpenDashboard(page);

    await focusSection(page)
      .getByRole("button", { name: `Snooze ${FOCUS_REVIEWER_MR}` })
      .click();
    await focusSection(page).getByRole("button", { name: "Tomorrow" }).click();

    await expectFocusMrHidden(page, FOCUS_REVIEWER_MR);
    await focusSection(page).getByRole("tab", { name: "1 hidden item" }).click();
    await expect(
      focusSection(page).getByRole("button", {
        name: `Restore ${FOCUS_REVIEWER_MR} to focus`,
      }),
    ).toBeVisible();
    await expect(focusSection(page).getByText(/Until /)).toBeVisible();
  });

  test("returns snoozed GitLab items after expiry when the E2E past-snooze hook is set", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-gitlab-snooze-expiry");
    await registerUser(page, email);
    await connectGitLabMock(page);
    await page.setExtraHTTPHeaders({
      [E2E_GITLAB_MOCK_HEADER]: "1",
      [E2E_SNOOZE_PAST_HEADER]: "1",
    });
    await page.goto("/");

    await focusSection(page)
      .getByRole("button", { name: `Snooze ${FOCUS_REVIEWER_MR}` })
      .click();
    await focusSection(page).getByRole("button", { name: "Tomorrow" }).click();

    await expectFocusMrVisible(page, FOCUS_REVIEWER_MR);
    await expect(
      focusSection(page).getByRole("tab", { name: /hidden item/ }),
    ).not.toBeVisible();
  });

  test("isolates GitLab focus dismissals between users", async ({ page }) => {
    const emailA = uniqueEmail("focus-gitlab-a");
    const emailB = uniqueEmail("focus-gitlab-b");

    await registerUser(page, emailA);
    await connectGitLabMockAndOpenDashboard(page);
    await focusSection(page)
      .getByRole("button", { name: `Hide ${FOCUS_REVIEWER_MR} from focus` })
      .click();
    await expectFocusMrHidden(page, FOCUS_REVIEWER_MR);

    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await registerUser(page, emailB);
    await connectGitLabMock(page, "user-b-token");
    await page.goto("/");
    await expectFocusMrVisible(page, FOCUS_REVIEWER_MR);
  });
});

test.describe("focus priority mixed jira gitlab", () => {
  test.use({
    extraHTTPHeaders: {
      [E2E_JIRA_MOCK_HEADER]: "1",
      [E2E_GITLAB_MOCK_HEADER]: "1",
    },
  });

  test("shows muted connect copy when only one integration is connected", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-jira-partial");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);

    await expect(
      focusSection(page).getByText("Connect GitLab to include merge requests"),
    ).toBeVisible();
    await expectFocusIssueVisible(page, "RTG-42");
  });

  test("interleaves Jira and GitLab items in subsections by updated DESC", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-mixed");
    await registerUser(page, email);
    await connectJiraMock(page);
    await saveWaitingColumns(page, [
      { projectKey: "WEB", statusName: "In Review" },
    ]);
    await connectGitLabMock(page);
    await page.goto("/");

    const section = focusSection(page);
    await expect(section.getByRole("heading", { name: "My tasks" })).toBeVisible();
    await expectFocusIssueVisible(page, "RTG-42");
    await expectFocusMrVisible(page, FOCUS_REVIEWER_MR);

    const myTasksList = section
      .getByRole("heading", { name: "My tasks" })
      .locator("xpath=following-sibling::ul[1]");
    await expect(myTasksList.locator("li").nth(0)).toContainText(FOCUS_REVIEWER_MR);
    await expect(myTasksList.locator("li").nth(1)).toContainText("RTG-42");

    await expect(section.getByRole("heading", { name: "Need follow-up" })).toBeVisible();
    await expectFocusIssueVisible(page, "WEB-5");
    await expectFocusMrVisible(page, FOCUS_STALE_OWNED_MR);
  });
});

test.describe("focus priority gitlab kimai", () => {
  test.describe.configure({ timeout: 60_000 });

  test.use({
    extraHTTPHeaders: {
      [E2E_GITLAB_MOCK_HEADER]: "1",
      [E2E_KIMAI_MOCK_HEADER]: "1",
    },
  });

  test("starts timer from GitLab focus row with saved mapping", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-gitlab-kimai");
    await registerUser(page, email);
    await connectKimaiAndGitLabMockAndOpenDashboard(page);
    await saveGitLabKimaiMapping(page, {
      gitlabProjectPath: "rtg/focus",
      kimaiProjectName: "Internal",
      kimaiActivityName: "Development",
    });

    await page.goto("/");
    await stopActiveTimerIfPresent(page);

    const section = focusSection(page);
    await expectFocusMrVisible(page, FOCUS_REVIEWER_MR);
    await section
      .getByRole("button", {
        name: "Start timer for Focus reviewer MR pending my review",
      })
      .click();

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
    await expect(
      section
        .getByRole("link", { name: FOCUS_REVIEWER_MR })
        .locator("xpath=ancestor::li[1]"),
    ).toHaveClass(/border-l-teal-400/);
  });

  test("opens mapping modal from GitLab focus row without saved mapping", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-gitlab-kimai-modal");
    await registerUser(page, email);
    await connectKimaiAndGitLabMockAndOpenDashboard(page);

    const section = focusSection(page);
    await expectFocusMrVisible(page, FOCUS_REVIEWER_MR);
    await section
      .getByRole("button", {
        name: "Start timer for Focus reviewer MR pending my review",
      })
      .click();

    await fillAndConfirmKimaiStartModal(page, {
      remember: true,
      rememberFor: "gitlab",
    });

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
  });
});
