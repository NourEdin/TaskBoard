import { describe, expect, it } from "vitest";
import { isIntegrationAuthError } from "@/lib/integration-auth-error";

describe("isIntegrationAuthError", () => {
  it("returns true for 401 and 403", () => {
    expect(isIntegrationAuthError({ status: 401 })).toBe(true);
    expect(isIntegrationAuthError({ status: 403 })).toBe(true);
  });

  it("returns false for other statuses and missing status", () => {
    expect(isIntegrationAuthError({ status: 500 })).toBe(false);
    expect(isIntegrationAuthError({ status: 404 })).toBe(false);
    expect(isIntegrationAuthError({})).toBe(false);
  });

  it("works with Jira/GitLab/Kimai-shaped failure objects", () => {
    expect(
      isIntegrationAuthError({
        ok: false as const,
        status: 401,
        error: "Jira rejected the credentials.",
      }),
    ).toBe(true);
    expect(
      isIntegrationAuthError({
        ok: false as const,
        status: 403,
        error: "GitLab rejected the API token.",
      }),
    ).toBe(true);
    expect(
      isIntegrationAuthError({
        ok: false as const,
        status: 502,
        error: "Kimai request failed (502).",
      }),
    ).toBe(false);
  });
});
