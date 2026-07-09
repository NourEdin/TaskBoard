import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  allowGoogleSignIn,
  defaultNameFromProfile,
  isEmailVerified,
  normalizeEmail,
  resolveUserForGoogleProfile,
} from "@/lib/auth-linking";

vi.mock("@/lib/db", () => ({
  prisma: {
    account: {
      findUnique: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

const mockedPrisma = prisma as unknown as {
  account: { findUnique: ReturnType<typeof vi.fn> };
  user: {
    findUnique: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
};

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Alice@Example.COM  ")).toBe("alice@example.com");
  });

  it("returns null for empty/whitespace/nullish", () => {
    expect(normalizeEmail(null)).toBeNull();
    expect(normalizeEmail(undefined)).toBeNull();
    expect(normalizeEmail("")).toBeNull();
    expect(normalizeEmail("   ")).toBeNull();
  });
});

describe("isEmailVerified", () => {
  it("accepts true and Date", () => {
    expect(isEmailVerified(true)).toBe(true);
    expect(isEmailVerified(new Date())).toBe(true);
  });

  it("rejects false/null/undefined", () => {
    expect(isEmailVerified(false)).toBe(false);
    expect(isEmailVerified(null)).toBe(false);
    expect(isEmailVerified(undefined)).toBe(false);
  });
});

describe("allowGoogleSignIn", () => {
  it("allows a verified Google profile with an email", () => {
    expect(
      allowGoogleSignIn({
        email: "  Alice@Example.COM ",
        email_verified: true,
      }),
    ).toBe(true);
  });

  it("rejects missing, empty, or unverified email", () => {
    expect(allowGoogleSignIn(null)).toBe(false);
    expect(allowGoogleSignIn(undefined)).toBe(false);
    expect(allowGoogleSignIn({ email: null, email_verified: true })).toBe(
      false,
    );
    expect(
      allowGoogleSignIn({ email: "alice@example.com", email_verified: false }),
    ).toBe(false);
    expect(
      allowGoogleSignIn({ email: "alice@example.com", email_verified: null }),
    ).toBe(false);
    expect(allowGoogleSignIn({ email: "alice@example.com" })).toBe(false);
  });
});

describe("defaultNameFromProfile", () => {
  it("prefers a non-empty trimmed profile name", () => {
    expect(defaultNameFromProfile("alice@example.com", "  Alice  ")).toBe(
      "Alice",
    );
  });

  it("falls back to the email local-part when name is empty", () => {
    expect(defaultNameFromProfile("alice@example.com", null)).toBe("alice");
    expect(defaultNameFromProfile("alice@example.com", "  ")).toBe("alice");
  });
});

describe("resolveUserForGoogleProfile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects when the email is missing", async () => {
    const result = await resolveUserForGoogleProfile({
      email: null,
      googleSub: "sub-1",
      emailVerified: true,
    });
    expect(result).toEqual({ ok: false, reason: "missing_email" });
    expect(mockedPrisma.account.findUnique).not.toHaveBeenCalled();
  });

  it("rejects when Google email is not verified", async () => {
    const result = await resolveUserForGoogleProfile({
      email: "alice@example.com",
      googleSub: "sub-1",
      emailVerified: false,
    });
    expect(result).toEqual({ ok: false, reason: "unverified_email" });
    expect(mockedPrisma.account.findUnique).not.toHaveBeenCalled();
  });

  it("returns the linked user when the account already exists", async () => {
    mockedPrisma.account.findUnique.mockResolvedValue({ userId: "user-1" });

    const result = await resolveUserForGoogleProfile({
      email: "alice@example.com",
      googleSub: "sub-existing",
      emailVerified: true,
    });

    expect(result).toEqual({
      ok: true,
      userId: "user-1",
      created: false,
      linked: false,
    });
    expect(mockedPrisma.user.findUnique).not.toHaveBeenCalled();
    expect(mockedPrisma.user.create).not.toHaveBeenCalled();
  });

  it("links to an existing user by normalized email", async () => {
    mockedPrisma.account.findUnique.mockResolvedValue(null);
    mockedPrisma.user.findUnique.mockResolvedValue({ id: "user-2" });

    const result = await resolveUserForGoogleProfile({
      email: "  BOB@Example.com ",
      googleSub: "sub-new",
      emailVerified: new Date(),
      name: "Bobby",
    });

    expect(result).toEqual({
      ok: true,
      userId: "user-2",
      created: false,
      linked: true,
    });
    expect(mockedPrisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: "bob@example.com" },
      select: { id: true },
    });
    expect(mockedPrisma.user.create).not.toHaveBeenCalled();
  });

  it("creates a new Google-only user when no email match exists", async () => {
    mockedPrisma.account.findUnique.mockResolvedValue(null);
    mockedPrisma.user.findUnique.mockResolvedValue(null);
    mockedPrisma.user.create.mockResolvedValue({ id: "user-new" });

    const result = await resolveUserForGoogleProfile({
      email: "carol@example.com",
      googleSub: "sub-brand-new",
      emailVerified: true,
      name: "Carol Smith",
      image: "https://example.com/carol.png",
    });

    expect(result).toEqual({
      ok: true,
      userId: "user-new",
      created: true,
      linked: false,
    });
    expect(mockedPrisma.user.create).toHaveBeenCalledWith({
      data: {
        email: "carol@example.com",
        name: "Carol Smith",
        image: "https://example.com/carol.png",
        emailVerified: expect.any(Date),
      },
      select: { id: true },
    });
  });
});
