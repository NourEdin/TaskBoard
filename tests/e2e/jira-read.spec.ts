import { expect, test } from "@playwright/test";
import {
  openProfileMenu,
  registerUser,
  uniqueEmail,
} from "./helpers/auth";
import { jiraSection } from "./helpers/focus";
import {
  connectJiraMock,
  connectJiraMockAndOpenDashboard,
} from "./helpers/jira";
import { E2E_JIRA_MOCK_HEADER } from "@/lib/jira";

// E2E uses a server-side Jira fixture when this header is present.
test.describe("jira read", () => {
  test.use({
    extraHTTPHeaders: { [E2E_JIRA_MOCK_HEADER]: "1" },
  });

  test("redirects unauthenticated visitors from integrations settings", async ({
    page,
  }) => {
    await page.goto("/settings/integrations");
    await expect(page).toHaveURL("/login");
  });

  test("shows connect prompt when no token is saved", async ({ page }) => {
    const email = uniqueEmail("jira-empty");
    await registerUser(page, email);

    await expect(page.getByRole("heading", { name: "Jira" })).toBeVisible();
    await expect(
      jiraSection(page).getByText("Connect Jira to see your assigned open issues."),
    ).toBeVisible();
    await expect(
      jiraSection(page).getByRole("link", { name: "Add your API token" }),
    ).toBeVisible();
  });

  test("profile dropdown links to integrations", async ({ page }) => {
    const email = uniqueEmail("jira-nav");
    await registerUser(page, email);

    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Integrations" }).click();
    await expect(page).toHaveURL("/settings/integrations");
    await expect(page.getByRole("heading", { name: "Integrations" })).toBeVisible();
  });

  test("saves token and lists mocked issues on dashboard", async ({ page }) => {
    const email = uniqueEmail("jira-list");
    await registerUser(page, email);

    await connectJiraMock(page);
    await page.goto("/");
    const jira = jiraSection(page);
    await expect(jira.getByRole("link", { name: "RTG-42" })).toBeVisible();
    await expect(jira.getByText("Mock assigned issue")).toBeVisible();
    await expect(page.getByLabel("Search Jira issues")).toBeVisible();

    const siteUrl = (process.env.JIRA_SITE_URL ?? "").replace(/\/$/, "");
    const issueLink = jira.getByRole("link", { name: "RTG-42" });
    await expect(issueLink).toHaveAttribute(
      "href",
      `${siteUrl}/browse/RTG-42`,
    );
    await expect(issueLink).toHaveAttribute("target", "_blank");
    await expect(issueLink).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("search narrows mocked issues", async ({ page }) => {
    const email = uniqueEmail("jira-search");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);
    const jira = jiraSection(page);

    await jira.getByLabel("Search Jira issues").fill("RTG-42");
    await jira.getByRole("button", { name: "Search", exact: true }).click();

    await expect(page).toHaveURL(/jiraSearch=RTG-42/);
    await expect(jira.getByText("RTG-42")).toBeVisible();
    await expect(jira.getByText("RTG-99")).not.toBeVisible();
  });

  test("search matches short terms and bracket prefixes in summaries", async ({
    page,
  }) => {
    const email = uniqueEmail("jira-search-brackets");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);
    const jira = jiraSection(page);

    await expect(jira.getByText("RTG-50")).toBeVisible();

    const search = jira.getByLabel("Search Jira issues");
    await search.fill("be");
    await expect(search).toHaveValue("be");
    await jira.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/jiraSearch=be/);
    await expect(jira.getByText("RTG-50")).toBeVisible();
    await expect(jira.getByText("RTG-42")).not.toBeVisible();

    await search.fill("[BE]");
    await expect(search).toHaveValue("[BE]");
    await jira.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/jiraSearch=%5BBE%5D/);
    await expect(jira.getByText("RTG-50")).toBeVisible();
    await expect(jira.getByText("RTG-42")).not.toBeVisible();
  });

  test("active sprints filter reduces mocked list", async ({ page }) => {
    const email = uniqueEmail("jira-sprint");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);
    const jira = jiraSection(page);

    await page.locator("#jira-filter-active-sprints").click();

    await expect(page).toHaveURL(/jiraActiveSprints=1/);
    await expect(page.locator("#jira-filter-active-sprints")).toBeChecked();
    await expect(jira.getByText("RTG-42")).toBeVisible();
    await expect(jira.getByText("RTG-99")).not.toBeVisible();
    await expect(page.getByText("4 tickets · 4 visible")).toBeVisible();
  });

  test("status filter reduces mocked list", async ({ page }) => {
    const email = uniqueEmail("jira-filter");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);
    const jira = jiraSection(page);

    await page.locator("#jira-filter-status").selectOption("In Review");

    await expect(page).toHaveURL(/jiraStatus=In\+Review/);
    await expect(jira.getByText("WEB-5")).toBeVisible();
    await expect(jira.getByText("RTG-42")).not.toBeVisible();
  });

  test("load more appends the next batch of mocked issues", async ({ page }) => {
    const email = uniqueEmail("jira-page");
    await registerUser(page, email);
    await connectJiraMockAndOpenDashboard(page);
    const jira = jiraSection(page);

    await expect(jira.getByRole("link", { name: "OPS-10" })).toBeVisible();
    await expect(page.getByText("31 tickets · 25 visible")).toBeVisible();
    await page.getByRole("button", { name: "Load more" }).click();

    await expect(page.getByText("31 tickets · 31 visible")).toBeVisible();
    await expect(jira.getByRole("link", { name: "OPS-10" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Load more" })).not.toBeVisible();
  });

  test("isolates Jira state between users", async ({ page }) => {
    const emailA = uniqueEmail("jira-a");
    const emailB = uniqueEmail("jira-b");

    await registerUser(page, emailA);
    await connectJiraMock(page, "user-a-token");
    await page.goto("/");
    await expect(jiraSection(page).getByText("RTG-42")).toBeVisible();

    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await registerUser(page, emailB);
    await expect(
      jiraSection(page).getByText("Connect Jira to see your assigned open issues."),
    ).toBeVisible();
    await expect(jiraSection(page).getByText("RTG-42")).not.toBeVisible();
  });
});
