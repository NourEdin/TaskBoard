import { expect, test } from "@playwright/test";
import {
  openProfileMenu,
  registerUser,
  uniqueEmail,
} from "./helpers/auth";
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
      page.getByText("Connect Jira to see your assigned open issues."),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Add your API token" })).toBeVisible();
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

    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Integrations" }).click();
    await page.getByLabel("Jira API token").fill("test-jira-token");
    await page.getByRole("button", { name: "Save token" }).click();
    await expect(page.getByText("Jira API token saved.")).toBeVisible();

    await page.goto("/");
    await expect(page.getByRole("link", { name: "RTG-42" })).toBeVisible();
    await expect(page.getByText("Mock assigned issue")).toBeVisible();
    await expect(page.getByLabel("Search Jira issues")).toBeVisible();

    const siteUrl = (process.env.JIRA_SITE_URL ?? "").replace(/\/$/, "");
    const issueLink = page.getByRole("link", { name: "RTG-42" });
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
    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Integrations" }).click();
    await page.getByLabel("Jira API token").fill("test-jira-token");
    await page.getByRole("button", { name: "Save token" }).click();
    await page.goto("/");

    await page.getByLabel("Search Jira issues").fill("RTG-42");
    await page.getByRole("button", { name: "Search", exact: true }).click();

    await expect(page).toHaveURL(/jiraSearch=RTG-42/);
    await expect(page.getByText("RTG-42")).toBeVisible();
    await expect(page.getByText("RTG-99")).not.toBeVisible();
  });

  test("search matches short terms and bracket prefixes in summaries", async ({
    page,
  }) => {
    const email = uniqueEmail("jira-search-brackets");
    await registerUser(page, email);
    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Integrations" }).click();
    await page.getByLabel("Jira API token").fill("test-jira-token");
    await page.getByRole("button", { name: "Save token" }).click();
    await page.goto("/");

    await expect(page.getByText("RTG-50")).toBeVisible();

    await page.getByLabel("Search Jira issues").fill("be");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText("RTG-50")).toBeVisible();
    await expect(page.getByText("RTG-42")).not.toBeVisible();

    await page.getByLabel("Search Jira issues").fill("[BE]");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText("RTG-50")).toBeVisible();
    await expect(page.getByText("RTG-42")).not.toBeVisible();
  });

  test("active sprints filter reduces mocked list", async ({ page }) => {
    const email = uniqueEmail("jira-sprint");
    await registerUser(page, email);
    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Integrations" }).click();
    await page.getByLabel("Jira API token").fill("test-jira-token");
    await page.getByRole("button", { name: "Save token" }).click();
    await page.goto("/");

    await page.locator("#jira-filter-active-sprints").click();

    await expect(page).toHaveURL(/jiraActiveSprints=1/);
    await expect(page.locator("#jira-filter-active-sprints")).toBeChecked();
    await expect(page.getByText("RTG-42")).toBeVisible();
    await expect(page.getByText("RTG-99")).not.toBeVisible();
    await expect(page.getByText("4 tickets · 4 visible · 1 page")).toBeVisible();
  });

  test("status filter reduces mocked list", async ({ page }) => {
    const email = uniqueEmail("jira-filter");
    await registerUser(page, email);
    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Integrations" }).click();
    await page.getByLabel("Jira API token").fill("test-jira-token");
    await page.getByRole("button", { name: "Save token" }).click();
    await page.goto("/");

    await page.locator("#jira-filter-status").selectOption("In Review");

    await expect(page).toHaveURL(/jiraStatus=In\+Review/);
    await expect(page.getByText("WEB-5")).toBeVisible();
    await expect(page.getByText("RTG-42")).not.toBeVisible();
  });

  test("pagination shows a second page", async ({ page }) => {
    const email = uniqueEmail("jira-page");
    await registerUser(page, email);
    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Integrations" }).click();
    await page.getByLabel("Jira API token").fill("test-jira-token");
    await page.getByRole("button", { name: "Save token" }).click();
    await page.goto("/");

    await expect(page.getByRole("link", { name: "OPS-10" })).toBeVisible();
    await expect(page.getByText("31 tickets · 25 visible · 2 pages")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();

    await expect(page).toHaveURL(/jiraPage=2/);
    await expect(page.getByText("Page 2 of 2")).toBeVisible();
    await expect(page.getByText("31 tickets · 6 visible · 2 pages")).toBeVisible();
    await expect(page.getByRole("link", { name: "OPS-10" })).not.toBeVisible();
  });

  test("isolates Jira state between users", async ({ page }) => {
    const emailA = uniqueEmail("jira-a");
    const emailB = uniqueEmail("jira-b");

    await registerUser(page, emailA);
    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Integrations" }).click();
    await page.getByLabel("Jira API token").fill("user-a-token");
    await page.getByRole("button", { name: "Save token" }).click();
    await expect(page.getByText("Jira API token saved.")).toBeVisible();
    await page.goto("/");
    await expect(page.getByText("RTG-42")).toBeVisible();

    await openProfileMenu(page);
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await registerUser(page, emailB);
    await expect(
      page.getByText("Connect Jira to see your assigned open issues."),
    ).toBeVisible();
    await expect(page.getByText("RTG-42")).not.toBeVisible();
  });
});
