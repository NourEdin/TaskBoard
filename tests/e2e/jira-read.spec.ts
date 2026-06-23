import { expect, test } from "@playwright/test";
import {
  openProfileMenu,
  registerUser,
  uniqueEmail,
} from "./helpers/auth";
import { E2E_JIRA_MOCK_HEADER } from "@/lib/jira";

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
    await expect(page.getByText("RTG-42")).toBeVisible();
    await expect(page.getByText("Mock assigned issue")).toBeVisible();
    await expect(page.getByText("In Progress")).toBeVisible();
    await expect(page.getByText("Medium")).toBeVisible();

    const siteUrl = (process.env.JIRA_SITE_URL ?? "").replace(/\/$/, "");
    const issueLink = page.getByRole("link", { name: "RTG-42" });
    await expect(issueLink).toHaveAttribute(
      "href",
      `${siteUrl}/browse/RTG-42`,
    );
    await expect(issueLink).toHaveAttribute("target", "_blank");
    await expect(issueLink).toHaveAttribute("rel", "noopener noreferrer");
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
