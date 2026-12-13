import { describe, it, expect } from "vitest";
import {
  accountStatusSchema,
  contentStatusSchema,
  publishingStatusSchema,
  socialAccountContractSchema,
  healthResponseSchema,
  QUEUE_NAMES,
} from "../index.js";

describe("@ternak-akun/contracts", () => {
  it("validates controlled status enums", () => {
    expect(accountStatusSchema.parse("CONNECTED")).toBe("CONNECTED");
    expect(contentStatusSchema.parse("QC_PENDING")).toBe("QC_PENDING");
    expect(publishingStatusSchema.parse("SUBMITTED")).toBe("SUBMITTED");
    expect(() => contentStatusSchema.parse("UNKNOWN")).toThrow();
  });

  it("validates social account contract without exposing credentials", () => {
    const parsed = socialAccountContractSchema.parse({
      id: "11111111-1111-4111-8111-111111111111",
      platform: "TIKTOK",
      handle: "@aar_finance_id",
      displayName: "AAR Finance ID",
      externalAccountId: null,
      status: "DISCONNECTED",
      publishingEligibility: "NOT_CONNECTED",
      nicheId: null,
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-10T10:00:00.000Z",
    });

    expect(parsed.publishingEligibility).toBe("NOT_CONNECTED");
    expect(QUEUE_NAMES.PUBLISHING).toBe("publishing");
  });

  it("validates health response schema", () => {
    const health = healthResponseSchema.parse({
      service: "ternak-akun-api",
      status: "ok",
      version: "0.1.0",
      environment: "test",
      uptimeSeconds: 12.5,
      timestamp: "2026-12-10T10:00:00.000Z",
    });
    expect(health.status).toBe("ok");
  });
});
