import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("@ternak-akun/database schema contract", () => {
  const schemaPath = path.resolve(import.meta.dirname, "../../prisma/schema.prisma");
  const schema = fs.readFileSync(schemaPath, "utf8");

  it("defines all 11 Sprint 0 core models", () => {
    const requiredModels = [
      "User",
      "Role",
      "UserRole",
      "SocialAccount",
      "Niche",
      "ContentPillar",
      "ContentPost",
      "MediaAsset",
      "PublishingJob",
      "PublishingLog",
      "AuditLog",
    ];
    for (const model of requiredModels) {
      expect(schema).toContain(`model ${model} {`);
    }
  });

  it("defines controlled status enums", () => {
    expect(schema).toContain("enum AccountStatus");
    expect(schema).toContain("enum ContentStatus");
    expect(schema).toContain("enum PublishingStatus");
    expect(schema).toContain("enum PublishingEligibilityStatus");
  });
});
