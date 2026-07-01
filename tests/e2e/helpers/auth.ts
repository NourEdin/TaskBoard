import { expect, type Page } from "@playwright/test";

export function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

export async function registerUser(
  page: Page,
  email: string,
  password = "password123",
) {
  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/", { timeout: 30_000 });
}

export async function openProfileMenu(page: Page) {
  const menu = page.getByRole("menu");
  if (await menu.isVisible()) {
    return;
  }
  await page.getByRole("button", { name: /Signed in as/ }).click();
  await expect(menu).toBeVisible();
}
