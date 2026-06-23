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

test.describe("manual todos", () => {
  test("redirects unauthenticated visitors to login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL("/login");
  });

  test("creates and lists a todo", async ({ page }) => {
    const email = uniqueEmail("create");
    await registerUser(page, email);

    await expect(
      page.getByText("No todos yet. Add your first task below."),
    ).toBeVisible();

    await page.getByPlaceholder("What needs doing?").fill("Buy milk");
    await page.getByRole("button", { name: "Add todo" }).click();

    await expect(page.getByText("Buy milk")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Buy milk")).toBeVisible();
  });

  test("toggles todo complete", async ({ page }) => {
    const email = uniqueEmail("toggle");
    await registerUser(page, email);

    await page.getByPlaceholder("What needs doing?").fill("Walk the dog");
    await page.getByRole("button", { name: "Add todo" }).click();

    const title = page.getByText("Walk the dog");
    const checkbox = page.getByRole("checkbox", {
      name: /Toggle complete for "Walk the dog"/,
    });

    await expect(title).toBeVisible();
    await expect(title).not.toHaveClass(/line-through/);
    await expect(checkbox).not.toBeChecked();

    await checkbox.click();
    await expect(title).toHaveClass(/line-through/);
    await expect(checkbox).toBeChecked();

    await checkbox.click();
    await expect(title).not.toHaveClass(/line-through/);
    await expect(checkbox).not.toBeChecked();
  });

  test("deletes a todo", async ({ page }) => {
    const email = uniqueEmail("delete");
    await registerUser(page, email);

    await page.getByPlaceholder("What needs doing?").fill("Temporary task");
    await page.getByRole("button", { name: "Add todo" }).click();
    await expect(page.getByText("Temporary task")).toBeVisible();

    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Temporary task")).not.toBeVisible();

    await page.reload();
    await expect(page.getByText("Temporary task")).not.toBeVisible();
  });

  test("isolates todos between users", async ({ page }) => {
    const emailA = uniqueEmail("usera");
    const emailB = uniqueEmail("userb");

    await registerUser(page, emailA);
    await page.getByPlaceholder("What needs doing?").fill("User A secret task");
    await page.getByRole("button", { name: "Add todo" }).click();
    await expect(page.getByText("User A secret task")).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await registerUser(page, emailB);
    await expect(page.getByText("User A secret task")).not.toBeVisible();
  });
});
