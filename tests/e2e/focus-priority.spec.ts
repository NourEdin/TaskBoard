import { expect, test } from "@playwright/test";
import {
  openProfileMenu,
  registerUser,
  uniqueEmail,
} from "./helpers/auth";
import {
  expectFocusIssueHidden,
  expectFocusIssueVisible,
  focusSection,
  jiraSection,
} from "./helpers/focus";
import {
  connectJiraMock,
  connectJiraMockAndOpenDashboard,
  saveWaitingColumns,
} from "./helpers/jira";
import {
  E2E_JIRA_MOCK_HEADER,
  E2E_SNOOZE_PAST_HEADER,
} from "@/lib/jira";

test.describe("focus priority", () => {
  test.use({
    extraHTTPHeaders: { [E2E_JIRA_MOCK_HEADER]: "1" },
  });

  test("redirects unauthenticated visitors from customization settings", async ({
    page,
  }) => {
    await page.goto("/settings/customization");
    await expect(page).toHaveURL("/login");
  });

  test("shows connect prompt when no Jira token is saved", async ({ page }) => {
    const email = uniqueEmail("focus-empty");
    await registerUser(page, email);

    await expect(
      focusSection(page).getByText(
        "Connect Jira and GitLab to see your top priority work.",
      ),
    ).toBeVisible();
    await expect(
      focusSection(page).getByRole("link", { name: "Add your API token" }),
    ).toBeVisible();
  });

  test("profile dropdown links to customization", async ({ page }) => {
    const email = uniqueEmail("focus-nav");
    await registerUser(page, email);

    await openProfileMenu(page);
    const customizationLink = page.getByRole("menuitem", { name: "Customization" });
    await expect(customizationLink).toBeVisible();
    await customizationLink.click({ noWaitAfter: true });
    await expect(page).toHaveURL("/settings/customization", { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Customization" })).toBeVisible();
  });

  test("lists in-progress issues under My tasks with priority styling", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-progress");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);

    const section = focusSection(page);
    await expect(section.getByRole("heading", { name: "My tasks" })).toBeVisible();
    await expectFocusIssueVisible(page, "RTG-42");
    await expect(
      section.getByRole("link", { name: "RTG-42" }).locator("xpath=ancestor::li[1]"),
    ).toHaveClass(/border-l-primary/);
  });

  test("does not show stale waiting issues before columns are configured", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-no-stale");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);

    await expectFocusIssueVisible(page, "RTG-42");
    await expectFocusIssueHidden(page, "WEB-5");
    await expect(
      focusSection(page).getByRole("heading", { name: "Need follow-up" }),
    ).not.toBeVisible();
  });

  test("shows stale issues under Need follow-up after saving waiting columns", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-stale");
    await registerUser(page, email);
    await connectJiraMock(page);
    await saveWaitingColumns(page, [
      { projectKey: "WEB", statusName: "In Review" },
    ]);
    await page.goto("/");

    const section = focusSection(page);
    await expect(section.getByRole("heading", { name: "My tasks" })).toBeVisible();
    await expect(section.getByRole("heading", { name: "Need follow-up" })).toBeVisible();
    await expectFocusIssueVisible(page, "WEB-5");
    await expect(
      section
        .getByRole("link", { name: "WEB-5" })
        .locator("xpath=ancestor::section[1]")
        .getByRole("heading", { name: "Need follow-up" }),
    ).toBeVisible();
  });

  test("hides a focus item and keeps it in the Jira inbox", async ({ page }) => {
    const email = uniqueEmail("focus-hide");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);

    await focusSection(page)
      .getByRole("button", { name: "Hide RTG-42 from focus" })
      .click();

    await expectFocusIssueHidden(page, "RTG-42");
    await expect(focusSection(page).getByRole("tab", { name: "1 hidden item" })).toBeVisible();
    await expect(jiraSection(page).getByRole("link", { name: "RTG-42" })).toBeVisible();
    await expect(
      jiraSection(page).getByRole("link", { name: "RTG-42" }).locator("xpath=ancestor::li[1]"),
    ).not.toHaveClass(/border-l-primary/);
  });

  test("restores a hidden focus item from the hidden tab", async ({ page }) => {
    const email = uniqueEmail("focus-restore");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);

    await focusSection(page)
      .getByRole("button", { name: "Hide RTG-42 from focus" })
      .click();
    await focusSection(page).getByRole("tab", { name: "1 hidden item" }).click();
    await focusSection(page)
      .getByRole("button", { name: "Restore RTG-42 to focus" })
      .click();

    await expectFocusIssueVisible(page, "RTG-42");
    await expect(
      focusSection(page).getByRole("tab", { name: /hidden item/ }),
    ).not.toBeVisible();
  });

  test("snoozes a focus item until the hidden tab", async ({ page }) => {
    const email = uniqueEmail("focus-snooze");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);

    await focusSection(page).getByRole("button", { name: "Snooze RTG-42" }).click();
    await focusSection(page).getByRole("button", { name: "Tomorrow" }).click();

    await expectFocusIssueHidden(page, "RTG-42");
    await focusSection(page).getByRole("tab", { name: "1 hidden item" }).click();
    await expect(
      focusSection(page).getByRole("button", { name: "Restore RTG-42 to focus" }),
    ).toBeVisible();
    await expect(focusSection(page).getByText(/Until /)).toBeVisible();
  });

  test("returns snoozed items after expiry when the E2E past-snooze hook is set", async ({
    page,
  }) => {
    const email = uniqueEmail("focus-snooze-expiry");
    await registerUser(page, email);
    await connectJiraMock(page);
    await page.setExtraHTTPHeaders({
      [E2E_JIRA_MOCK_HEADER]: "1",
      [E2E_SNOOZE_PAST_HEADER]: "1",
    });
    await page.goto("/");

    await focusSection(page).getByRole("button", { name: "Snooze RTG-42" }).click();
    await focusSection(page).getByRole("button", { name: "Tomorrow" }).click();

    await expectFocusIssueVisible(page, "RTG-42");
    await expect(
      focusSection(page).getByRole("tab", { name: /hidden item/ }),
    ).not.toBeVisible();
  });

  test("isolates focus dismissals between users", async ({ page }) => {
    const emailA = uniqueEmail("focus-a");
    const emailB = uniqueEmail("focus-b");

    await registerUser(page, emailA);
    await connectJiraMockAndOpenDashboard(page);
    await focusSection(page)
      .getByRole("button", { name: "Hide RTG-42 from focus" })
      .click();
    await expectFocusIssueHidden(page, "RTG-42");

    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await registerUser(page, emailB);
    await connectJiraMock(page, "user-b-token");
    await page.goto("/");
    await expectFocusIssueVisible(page, "RTG-42");
  });

  test("isolates waiting columns between users", async ({ page }) => {
    const emailA = uniqueEmail("focus-waiting-a");
    const emailB = uniqueEmail("focus-waiting-b");

    await registerUser(page, emailA);
    await connectJiraMock(page);
    await saveWaitingColumns(page, [
      { projectKey: "WEB", statusName: "In Review" },
    ]);
    await page.goto("/");
    await expectFocusIssueVisible(page, "WEB-5");

    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await registerUser(page, emailB);
    await connectJiraMock(page, "user-b-token");
    await page.goto("/settings/customization");
    await expect(
      page.locator('input[value="WEB|In Review"]'),
    ).not.toBeChecked();

    await page.goto("/");
    await expectFocusIssueHidden(page, "WEB-5");
    await expect(
      focusSection(page).getByRole("heading", { name: "Need follow-up" }),
    ).not.toBeVisible();
  });
});
