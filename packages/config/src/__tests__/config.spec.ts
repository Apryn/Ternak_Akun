import { describe, it, expect } from "vitest";
import {
  validateServerEnv,
  EnvValidationError,
  redactSecrets,
  hashPassword,
  verifyPassword,
  encryptSecret,
  decryptSecret,
} from "../index.js";

describe("@ternak-akun/config", () => {
  describe("validateServerEnv", () => {
    it("accepts valid development configuration without external provider keys", () => {
      const env = validateServerEnv({
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://user:pass@localhost:5432/ternak_akun",
        REDIS_URL: "redis://localhost:6379",
      });

      expect(env.NODE_ENV).toBe("development");
      expect(env.API_PORT).toBe(4000);
      expect(env.GEMINI_API_KEY).toBeUndefined();
      expect(env.TIKTOK_CLIENT_KEY).toBeUndefined();
    });

    it("fails safely when required DATABASE_URL or REDIS_URL is missing", () => {
      expect(() =>
        validateServerEnv({
          NODE_ENV: "development",
        }),
      ).toThrow(EnvValidationError);
    });

    it("requires strong JWT_SECRET and ENCRYPTION_KEY in production", () => {
      expect(() =>
        validateServerEnv({
          NODE_ENV: "production",
          DATABASE_URL: "postgresql://user:pass@localhost:5432/ternak_akun",
          REDIS_URL: "redis://localhost:6379",
          JWT_SECRET: "short",
          ENCRYPTION_KEY: "short",
        }),
      ).toThrow(EnvValidationError);
    });
  });

  describe("redactSecrets", () => {
    it("redacts sensitive fields and credentials in connection URLs", () => {
      const redacted = redactSecrets({
        DATABASE_URL: "postgresql://ternak:supersecret@localhost:5432/db",
        JWT_SECRET: "my-secret-value",
        nested: {
          accessToken: "oauth-token-123",
          safeField: "visible",
        },
      });

      expect(redacted.DATABASE_URL).toBe("postgresql://ternak:[REDACTED]@localhost:5432/db");
      expect(redacted.JWT_SECRET).toBe("[REDACTED]");
      expect(redacted.nested.accessToken).toBe("[REDACTED]");
      expect(redacted.nested.safeField).toBe("visible");
    });
  });

  describe("crypto helpers", () => {
    it("hashes and verifies passwords safely", async () => {
      const hashed = await hashPassword("StrongPass#2026");
      expect(hashed).not.toContain("StrongPass#2026");
      expect(await verifyPassword("StrongPass#2026", hashed)).toBe(true);
      expect(await verifyPassword("WrongPassword", hashed)).toBe(false);
    });

    it("encrypts and decrypts OAuth tokens using AES-256-GCM", () => {
      const key = "0123456789abcdef0123456789abcdef";
      const token = "tt_oauth_sample_token_value";
      const ciphertext = encryptSecret(token, key);
      expect(ciphertext).not.toContain(token);
      expect(decryptSecret(ciphertext, key)).toBe(token);
    });
  });
});
