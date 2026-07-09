import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { authorizeCredentials } from "@/lib/credentials-authorize";
import { verifyPassword } from "@/lib/password";

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
  },
}));

vi.mock("@/lib/password", () => ({
  verifyPassword: vi.fn(),
}));

const mockedPrisma = prisma as unknown as {
  user: { findUnique: ReturnType<typeof vi.fn> };
};

const mockedVerify = verifyPassword as unknown as ReturnType<typeof vi.fn>;

describe("authorizeCredentials", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null when email or password is missing", async () => {
    expect(await authorizeCredentials(undefined)).toBeNull();
    expect(await authorizeCredentials({})).toBeNull();
    expect(
      await authorizeCredentials({ email: "alice@example.com" }),
    ).toBeNull();
    expect(await authorizeCredentials({ password: "hunter2!!" })).toBeNull();
    expect(mockedPrisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("returns null when no user matches the normalized email", async () => {
    mockedPrisma.user.findUnique.mockResolvedValue(null);

    const result = await authorizeCredentials({
      email: "  Alice@Example.COM  ",
      password: "hunter2!!",
    });

    expect(result).toBeNull();
    expect(mockedPrisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: "alice@example.com" },
    });
    expect(mockedVerify).not.toHaveBeenCalled();
  });

  it("returns null when the user has no passwordHash (Google-only account)", async () => {
    mockedPrisma.user.findUnique.mockResolvedValue({
      id: "user-google",
      email: "carol@example.com",
      name: "Carol",
      image: null,
      passwordHash: null,
    });

    const result = await authorizeCredentials({
      email: "carol@example.com",
      password: "hunter2!!",
    });

    expect(result).toBeNull();
    expect(mockedVerify).not.toHaveBeenCalled();
  });

  it("returns null when the password does not match", async () => {
    mockedPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "alice@example.com",
      name: "Alice",
      image: null,
      passwordHash: "hashed",
    });
    mockedVerify.mockResolvedValue(false);

    const result = await authorizeCredentials({
      email: "alice@example.com",
      password: "wrong-password",
    });

    expect(result).toBeNull();
    expect(mockedVerify).toHaveBeenCalledWith("wrong-password", "hashed");
  });

  it("returns the sanitized user on a valid password", async () => {
    mockedPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "alice@example.com",
      name: "Alice",
      image: "https://example.com/a.png",
      passwordHash: "hashed",
    });
    mockedVerify.mockResolvedValue(true);

    const result = await authorizeCredentials({
      email: "alice@example.com",
      password: "correct-password",
    });

    expect(result).toEqual({
      id: "user-1",
      email: "alice@example.com",
      name: "Alice",
      image: "https://example.com/a.png",
    });
  });
});
