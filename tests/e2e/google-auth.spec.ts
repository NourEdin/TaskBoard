import { expect, test, type Page } from "@playwright/test";
import { registerUser, uniqueEmail } from "./helpers/auth";

/**
 * Simulates a completed Google OAuth handshake by POSTing to the Auth.js
 * `test-google` Credentials provider. That provider is only registered when
 * `AUTH_E2E_GOOGLE_MOCK=1` is set on the `app` container (see
 * `docker-compose.override.yml`).
 *
 * The endpoint mirrors what Auth.js does after a real Google callback: look up
 * the account, auto-link to a user with the same email, or create a new
 * Google-only user.
 */
async function signInWithGoogleMock(
  page: Page,
  {
    email,
    name,
    googleSub = `google-sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  }: { email: string; name: string; googleSub?: string },
) {
  const csrfResponse = await page.request.get("/api/auth/csrf");
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };

  const response = await page.request.post(
    "/api/auth/callback/test-google",
    {
      form: {
        csrfToken,
        email,
        name,
        googleSub,
        callbackUrl: "/",
        redirect: "false",
        json: "true",
      },
    },
  );
  expect([200, 302]).toContain(response.status());
}

test.describe("Google auth", () => {
  test("login page shows both password form and Google sign-in", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in with Google" }),
    ).toBeVisible();
  });

  test("creates a new user on first Google sign-in", async ({ page }) => {
    const email = uniqueEmail("google-new");

    await signInWithGoogleMock(page, {
      email,
      name: "Google New User",
    });

    await page.goto("/");
    await expect(page).toHaveURL("/", { timeout: 15_000 });

    await expect(
      page.getByText("No todos yet. Add your first task below."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Signed in as/ })).toBeVisible();
  });

  test("auto-links Google account to an existing password user", async ({
    page,
  }) => {
    const email = uniqueEmail("google-link");

    // Start as a password user with data.
    await registerUser(page, email);
    await page
      .getByPlaceholder("What needs doing?")
      .fill("Password todo for auto-link");
    await page.getByRole("button", { name: "Add todo" }).click();
    await expect(page.getByText("Password todo for auto-link")).toBeVisible();

    // Sign out.
    await page.getByRole("button", { name: /Signed in as/ }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    // Sign in with Google using the SAME email — should reach the same account
    // with existing todos preserved.
    await signInWithGoogleMock(page, {
      email,
      name: "Ignored For Existing User",
    });

    await page.goto("/");
    await expect(page).toHaveURL("/", { timeout: 15_000 });
    await expect(page.getByText("Password todo for auto-link")).toBeVisible();
  });

  test("logout after Google sign-in clears the session", async ({ page }) => {
    const email = uniqueEmail("google-logout");
    await signInWithGoogleMock(page, { email, name: "Logout Tester" });

    await page.goto("/");
    await expect(page).toHaveURL("/", { timeout: 15_000 });

    await page.getByRole("button", { name: /Signed in as/ }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    await page.goto("/");
    await expect(page).toHaveURL("/login");
  });
});
