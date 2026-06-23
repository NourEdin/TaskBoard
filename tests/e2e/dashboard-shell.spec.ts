import { expect, test } from "@playwright/test";
import { registerUser, uniqueEmail } from "./helpers/auth";

test.describe("dashboard shell", () => {
  test("shows nav, focus section, and inbox when logged in", async ({
    page,
  }) => {
    const email = uniqueEmail("shell");
    await registerUser(page, email);

    await expect(page.getByRole("img", { name: "RTG logo" })).toBeVisible();
    await expect(page.getByText("Task Board", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Signed in as/ })).toBeVisible();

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
