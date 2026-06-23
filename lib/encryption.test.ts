import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/lib/encryption";

const TEST_KEY = Buffer.alloc(32, 7).toString("base64");

describe("encryption", () => {
  it("round-trips plaintext", () => {
    process.env.ENCRYPTION_KEY = TEST_KEY;
    const plaintext = "my-secret-jira-token";
    const ciphertext = encrypt(plaintext);

    expect(ciphertext).not.toContain(plaintext);
    expect(decrypt(ciphertext)).toBe(plaintext);
  });

  it("produces different ciphertext for the same input", () => {
    process.env.ENCRYPTION_KEY = TEST_KEY;
    const a = encrypt("token");
    const b = encrypt("token");

    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe("token");
    expect(decrypt(b)).toBe("token");
  });
});
