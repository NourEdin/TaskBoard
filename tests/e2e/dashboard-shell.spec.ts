import { expect, test } from "@playwright/test";
import { registerUser, uniqueEmail } from "./helpers/auth";

test.describe("dashboard shell", () => {
  test("shows nav, top priority section, and checklist when logged in", async ({
    page,
  }) => {
    const email = uniqueEmail("shell");
    await registerUser(page, email);

    await expect(page.getByRole("img", { name: "RTG logo" })).toBeVisible();
    await expect(page.getByText("Task Board", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Signed in as/ })).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Top Priority" }),
    ).toBeVisible();
    await expect(
      page.getByText("Connect Jira and GitLab to see your top priority work."),
    ).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "My Checklist" }),
    ).toBeVisible();
    await expect(
      page.getByText("No todos yet. Add your first task below."),
    ).toBeVisible();
  });
});
