import { expect, test } from "@playwright/test";

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function registerUser(
  page: import("@playwright/test").Page,
  email: string,
  password = "password123",
) {
  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");
}

test.describe("dashboard shell", () => {
  test("shows nav, focus section, and inbox when logged in", async ({
    page,
  }) => {
    const email = uniqueEmail("shell");
    await registerUser(page, email);

    await expect(page.getByRole("img", { name: "RTG logo" })).toBeVisible();
    await expect(page.getByText("Task Board", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();

    await expect(page.getByRole("heading", { name: "Focus" })).toBeVisible();
    await expect(
      page.getByText("Focus items will appear here"),
    ).toBeVisible();

    await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
    await expect(
      page.getByText("No todos yet. Add your first task below."),
    ).toBeVisible();
  });
});
