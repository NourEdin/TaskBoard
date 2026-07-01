import { expect, test } from "@playwright/test";
import {
  openProfileMenu,
  registerUser,
  uniqueEmail,
} from "./helpers/auth";
import { jiraSection } from "./helpers/focus";
import {
  connectKimaiAndJiraMock,
  connectKimaiAndJiraMockAndOpenDashboard,
  connectKimaiMock,
  connectKimaiMockAndOpenDashboard,
  E2E_KIMAI_MOCK_HEADER,
  fillAndConfirmKimaiStartModal,
  clickActiveTimerStop,
  kimaiSection,
  resetKimaiMockState,
  saveKimaiMapping,
  stopActiveTimerIfPresent,
} from "./helpers/kimai";
import { E2E_JIRA_MOCK_HEADER } from "@/lib/jira";

// E2E uses server-side Kimai fixtures when E2E_KIMAI_MOCK_HEADER is present.
test.describe("kimai timer", () => {
  test.describe.configure({ timeout: 60_000 });

  test.use({
    extraHTTPHeaders: {
      [E2E_JIRA_MOCK_HEADER]: "1",
      [E2E_KIMAI_MOCK_HEADER]: "1",
    },
  });

  test.beforeEach(async ({ request }) => {
    await resetKimaiMockState(request);
  });

  test("redirects unauthenticated visitors from integrations settings", async ({
    page,
  }) => {
    await page.goto("/settings/integrations");
    await expect(page).toHaveURL("/login");
  });

  test("shows connect prompt when no Kimai token is saved", async ({ page }) => {
    const email = uniqueEmail("kimai-empty");
    await registerUser(page, email);

    await expect(page.getByRole("heading", { name: "Kimai" })).toBeVisible();
    await expect(
      kimaiSection(page).getByText(
        "Connect Kimai to see your recent timesheet entries.",
      ),
    ).toBeVisible();
    await expect(
      kimaiSection(page).getByRole("link", { name: "Add your API token" }),
    ).toBeVisible();
  });

  test("profile dropdown links to integrations for Kimai token", async ({
    page,
  }) => {
    const email = uniqueEmail("kimai-nav");
    await registerUser(page, email);

    await openProfileMenu(page);
    const integrationsLink = page.getByRole("menuitem", { name: "Integrations" });
    await expect(integrationsLink).toBeVisible();
    await integrationsLink.click({ noWaitAfter: true });
    await expect(page).toHaveURL("/settings/integrations");
    await expect(page.getByLabel("Kimai API token")).toBeVisible();
  });

  test("saves Kimai token and lists mocked timesheets on dashboard", async ({
    page,
  }) => {
    const email = uniqueEmail("kimai-list");
    await registerUser(page, email);

    await connectKimaiMockAndOpenDashboard(page);
    const kimai = kimaiSection(page);

    await expect(kimai.getByText("RTG-42: Active mock timer")).toBeVisible();
    await expect(page.getByLabel("Search Kimai timesheets")).toBeVisible();

    const kimaiBaseUrl = (
      process.env.KIMAI_BASE_URL ?? "https://kimai.rtg.internal"
    ).replace(/\/$/, "");
    const timesheetLink = kimai.getByRole("link", {
      name: "RTG-42: Active mock timer",
    });
    await expect(timesheetLink).toHaveAttribute(
      "href",
      `${kimaiBaseUrl}/timesheet/1/edit`,
    );
    await expect(timesheetLink).toHaveAttribute("target", "_blank");
  });

  test("preserves running elapsed after page refresh", async ({ page }) => {
    const email = uniqueEmail("kimai-refresh-elapsed");
    await registerUser(page, email);
    await connectKimaiMock(page);
    await page.goto("/");

    const banner = page.getByTestId("active-timer-banner");
    const elapsed = banner.locator("time");
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await expect(elapsed).toHaveText("00:30");

    await page.reload();
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await expect(elapsed).toHaveText("00:30");
    await expect(elapsed).not.toHaveText("00:00");
  });

  test("starts timer at zero elapsed", async ({ page }) => {
    const email = uniqueEmail("kimai-start-zero");
    await registerUser(page, email);
    await connectKimaiAndJiraMockAndOpenDashboard(page);

    const jira = jiraSection(page);
    await expect(jira.getByRole("link", { name: "RTG-42" })).toBeVisible({
      timeout: 15_000,
    });
    await jira
      .getByRole("button", { name: "Start timer for Mock assigned issue" })
      .click();
    await fillAndConfirmKimaiStartModal(page);

    await expect(
      page.getByTestId("active-timer-banner").locator("time"),
    ).toHaveText("00:00");
  });

  test("shows stopped timesheet duration in minute precision", async ({
    page,
  }) => {
    const email = uniqueEmail("kimai-stopped-minutes");
    await registerUser(page, email);
    await connectKimaiMockAndOpenDashboard(page);

    const stoppedRow = kimaiSection(page).getByTestId("kimai-timesheet-row-2");
    await expect(stoppedRow.getByText("RTG-50: Deployment checklist")).toBeVisible();
    await expect(stoppedRow.getByText("01:30", { exact: true })).toBeVisible();
    await expect(stoppedRow.getByText("01:30:00")).not.toBeVisible();
  });

  test("starts and stops timer from Jira row with saved mapping", async ({
    page,
  }) => {
    const email = uniqueEmail("kimai-jira-start");
    await registerUser(page, email);

    await connectKimaiAndJiraMock(page);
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
      kimaiSection(page)
        .getByRole("link", { name: "RTG-42: Mock assigned issue" })
        .first(),
    ).toBeVisible();
    await expect(
      jira.getByRole("button", { name: "Stop timer for Mock assigned issue" }),
    ).toBeEnabled({ timeout: 15_000 });
    await jira
      .getByRole("button", { name: "Stop timer for Mock assigned issue" })
      .click();

    await expect(page.getByTestId("active-timer-banner")).not.toBeVisible();
    await expect(
      jira.getByRole("button", { name: "Start timer for Mock assigned issue" }),
    ).toBeVisible();
  });

  test("opens modal for Jira row without mapping and can remember mapping", async ({
    page,
  }) => {
    const email = uniqueEmail("kimai-jira-modal");
    await registerUser(page, email);
    await connectKimaiAndJiraMockAndOpenDashboard(page);

    const jira = jiraSection(page);
    await expect(jira.getByRole("link", { name: "RTG-42" })).toBeVisible({
      timeout: 15_000,
    });
    await jira
      .getByRole("button", { name: "Start timer for Mock assigned issue" })
      .click();

    await fillAndConfirmKimaiStartModal(page, { remember: true });

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "Mock assigned issue",
    );

    await stopActiveTimerIfPresent(page);
    await jira
      .getByRole("button", { name: "Start timer for Mock assigned issue" })
      .click();

    await expect(page.getByRole("dialog", { name: "Start timer" })).not.toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("always opens modal for manual todos", async ({ page }) => {
    const email = uniqueEmail("kimai-manual-modal");
    await registerUser(page, email);
    await connectKimaiMockAndOpenDashboard(page);
    await stopActiveTimerIfPresent(page);

    await page.getByPlaceholder("What needs doing?").fill("Buy milk");
    await page.getByRole("button", { name: "Add todo" }).click();

    await page
      .getByRole("button", { name: 'Start timer for Buy milk' })
      .click();
    await fillAndConfirmKimaiStartModal(page);

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "Buy milk",
    );

    await stopActiveTimerIfPresent(page);
    await page.getByRole("button", { name: 'Start timer for Buy milk' }).click();
    await expect(page.getByRole("dialog", { name: "Start timer" })).toBeVisible();
  });

  test("stops active timer from global header control", async ({ page }) => {
    const email = uniqueEmail("kimai-global-stop");
    await registerUser(page, email);
    await connectKimaiAndJiraMockAndOpenDashboard(page);

    const jira = jiraSection(page);
    await expect(jira.getByRole("link", { name: "RTG-42" })).toBeVisible({
      timeout: 15_000,
    });
    await jira
      .getByRole("button", { name: "Start timer for Mock assigned issue" })
      .click();
    await fillAndConfirmKimaiStartModal(page);

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
    await clickActiveTimerStop(page);
  });

  test("switches active task when starting timer on another Jira row", async ({
    page,
  }) => {
    const email = uniqueEmail("kimai-switch");
    await registerUser(page, email);
    await connectKimaiAndJiraMockAndOpenDashboard(page);

    const jira = jiraSection(page);
    await expect(jira.getByRole("link", { name: "RTG-42" })).toBeVisible({
      timeout: 15_000,
    });

    await jira
      .getByRole("button", { name: "Start timer for Mock assigned issue" })
      .click();
    await fillAndConfirmKimaiStartModal(page);
    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "Mock assigned issue",
    );

    await jira
      .getByRole("button", {
        name: "Start timer for [BE] Techieplus.plus Deployment Checklist",
      })
      .click();
    await fillAndConfirmKimaiStartModal(page);

    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "[BE] Techieplus.plus Deployment Checklist",
      { timeout: 15_000 },
    );
    await expect(
      jira.getByRole("button", { name: "Stop timer for Mock assigned issue" }),
    ).not.toBeVisible();
    await expect(
      jira.getByRole("button", {
        name: "Stop timer for [BE] Techieplus.plus Deployment Checklist",
      }),
    ).toBeVisible();
  });

  test("search narrows mocked Kimai timesheets", async ({ page }) => {
    const email = uniqueEmail("kimai-search");
    await registerUser(page, email);
    await connectKimaiMockAndOpenDashboard(page);
    const kimai = kimaiSection(page);

    await kimai.locator("#kimai-search").fill("RTG-50");
    await kimai.getByRole("button", { name: "Search", exact: true }).click();

    await expect(page).toHaveURL(/kimaiSearch=RTG-50/, { timeout: 15_000 });
    await expect(kimai.getByText("RTG-50: Deployment checklist")).toBeVisible();
    await expect(kimai.getByText("RTG-42: Active mock timer")).not.toBeVisible();
  });

  test("project filter reduces mocked Kimai list", async ({ page }) => {
    const email = uniqueEmail("kimai-filter-project");
    await registerUser(page, email);
    await connectKimaiMockAndOpenDashboard(page);
    const kimai = kimaiSection(page);

    await kimai.locator("#kimai-filter-project").selectOption("2");

    await expect(page).toHaveURL(/kimaiProject=2/, { timeout: 15_000 });
    await expect(kimai.getByText("Client support call")).toBeVisible();
    await expect(kimai.getByText("RTG-42: Active mock timer")).not.toBeVisible();
  });

  test("state filter shows only running mocked entries", async ({ page }) => {
    const email = uniqueEmail("kimai-filter-state");
    await registerUser(page, email);
    await connectKimaiMockAndOpenDashboard(page);
    const kimai = kimaiSection(page);

    await page.getByPlaceholder("What needs doing?").fill("State filter running entry");
    await page.getByRole("button", { name: "Add todo" }).click();
    await page
      .getByRole("button", { name: "Start timer for State filter running entry" })
      .click();
    await fillAndConfirmKimaiStartModal(page);
    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "State filter running entry",
    );

    await kimai.locator("#kimai-filter-state").selectOption("running");

    await expect(page).toHaveURL(/kimaiState=running/, { timeout: 15_000 });
    await expect(kimai.getByText(/^Running \(/)).toBeVisible();
    await expect(kimai.getByText("RTG-50: Deployment checklist")).not.toBeVisible();
  });

  test("load more appends the next batch of mocked Kimai entries", async ({
    page,
  }) => {
    const email = uniqueEmail("kimai-load-more");
    await registerUser(page, email);
    await connectKimaiMockAndOpenDashboard(page);
    const kimai = kimaiSection(page);

    await expect(kimai.getByText(/\d+ entries · 25 visible/)).toBeVisible();
    const rows = kimai.locator('[data-testid^="kimai-timesheet-row-"]');
    await expect(rows).toHaveCount(25);

    await kimai.getByRole("button", { name: "Load more" }).click();

    await expect(rows).toHaveCount(34, { timeout: 30_000 });
    await expect(kimai.getByRole("button", { name: "Load more" })).not.toBeVisible({
      timeout: 15_000,
    });
    await expect(kimai.getByText(/34 entries · 34 visible/)).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      kimai.getByRole("link", { name: "Older entry outside 30d window" }),
    ).toBeVisible();
  });

  test("restarts and stops a stopped Kimai list row", async ({ page }) => {
    const email = uniqueEmail("kimai-list-restart");
    await registerUser(page, email);
    await connectKimaiMockAndOpenDashboard(page);
    await stopActiveTimerIfPresent(page);

    const kimai = kimaiSection(page);
    const stoppedRow = kimai.getByTestId("kimai-timesheet-row-2");
    await expect(stoppedRow.getByText("RTG-50: Deployment checklist")).toBeVisible();

    await stoppedRow
      .getByRole("button", { name: "Restart this timesheet entry" })
      .click();

    await expect(page.getByTestId("active-timer-banner")).toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).toContainText(
      "Deployment checklist",
    );
    await expect(
      kimai.getByRole("link", { name: "RTG-50: Deployment checklist" }).first(),
    ).toBeVisible();

    await page.getByTestId("active-timer-stop").click();
    await expect(page.getByTestId("active-timer-banner")).not.toBeVisible();
    await expect(stoppedRow.getByText(/^Running \(/)).not.toBeVisible();
    await expect(
      stoppedRow.getByRole("button", { name: "Restart this timesheet entry" }),
    ).toBeVisible();
  });

  test("isolates Kimai credentials between users", async ({ page }) => {
    const emailA = uniqueEmail("kimai-a");
    const emailB = uniqueEmail("kimai-b");

    await registerUser(page, emailA);
    await connectKimaiMock(page, "user-a-kimai-token");
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(kimaiSection(page).getByText("RTG-42: Active mock timer")).toBeVisible();
    await stopActiveTimerIfPresent(page);

    await openProfileMenu(page);
    await Promise.all([
      page.waitForURL("/login", { timeout: 15_000 }),
      page.getByRole("menuitem", { name: "Sign out" }).click(),
    ]);

    await registerUser(page, emailB);
    await expect(
      kimaiSection(page).getByText(
        "Connect Kimai to see your recent timesheet entries.",
      ),
    ).toBeVisible();
    await expect(page.getByTestId("active-timer-banner")).not.toBeVisible();
    await expect(
      jiraSection(page).getByText(
        "Connect Jira to see your assigned open issues.",
      ),
    ).toBeVisible();
  });
});
