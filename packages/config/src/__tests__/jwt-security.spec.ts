import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  redactSecrets,
  sha256Hex,
  signJwt,
  verifyJwt,
  verifyPassword,
} from "../index.js";

describe("@ternak-akun/config security & JWT utilities", () => {
  const secret = "test-jwt-secret-key-at-least-32-characters-long";

  it("signs and verifies HS256 JWT tokens and rejects tampered or expired tokens", () => {
    const { token } = signJwt(
      { sub: "user-1", email: "admin@aargroup.local", roles: ["SUPER_ADMIN"], sid: "sess-1" },
      secret,
      3600,
    );
    const decoded = verifyJwt(token, secret);
    expect(decoded?.sub).toBe("user-1");
    expect(decoded?.roles).toEqual(["SUPER_ADMIN"]);

    // Tampered token rejected
    expect(verifyJwt(`${token}tampered`, secret)).toBeNull();
    // Wrong secret rejected
    expect(verifyJwt(token, "wrong-secret-key-at-least-32-chars")).toBeNull();
    // Expired token rejected
    const expired = signJwt(
      { sub: "user-1", email: "admin@aargroup.local", roles: ["VIEWER"], sid: "sess-2" },
      secret,
      -10,
    );
    expect(verifyJwt(expired.token, secret)).toBeNull();
  });

  it("hashes and verifies passwords with scrypt and encrypts tokens with AES-256-GCM", async () => {
    const hash = await hashPassword("StrongPass123!");
    expect(await verifyPassword("StrongPass123!", hash)).toBe(true);
    expect(await verifyPassword("WrongPass123!", hash)).toBe(false);

    const enc = encryptSecret("tiktok_oauth_access_token_xyz", secret);
    expect(enc).not.toContain("tiktok_oauth_access_token_xyz");
    expect(decryptSecret(enc, secret)).toBe("tiktok_oauth_access_token_xyz");
    expect(sha256Hex("abc")).toHaveLength(64);
  });

  it("redacts passwords, tokens, and URL credentials", () => {
    const cleaned = redactSecrets({
      password: "secret",
      accessToken: "tok_123",
      url: "postgresql://user:pass123@127.0.0.1:5432/db",
    });
    expect(cleaned.password).toBe("[REDACTED]");
    expect(cleaned.accessToken).toBe("[REDACTED]");
    expect(cleaned.url).toBe("postgresql://user:[REDACTED]@127.0.0.1:5432/db");
  });
});
