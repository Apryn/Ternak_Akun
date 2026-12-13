import { describe, expect, it } from "vitest";
import {
  createAccountDtoSchema,
  hasPermission,
  PERMISSIONS,
  schedulePublishingDtoSchema,
} from "../index.js";

describe("@ternak-akun/contracts RBAC & DTO validation", () => {
  it("enforces role permission boundaries across SUPER_ADMIN, ADMIN, OPERATOR, VIEWER", () => {
    expect(hasPermission(["SUPER_ADMIN"], PERMISSIONS.ROLES_MANAGE)).toBe(true);
    expect(hasPermission(["ADMIN"], PERMISSIONS.CONTENT_APPROVE)).toBe(true);
    expect(hasPermission(["ADMIN"], PERMISSIONS.ROLES_MANAGE)).toBe(false);
    expect(hasPermission(["OPERATOR"], PERMISSIONS.CONTENT_WRITE)).toBe(true);
    expect(hasPermission(["OPERATOR"], PERMISSIONS.CONTENT_APPROVE)).toBe(false);
    expect(hasPermission(["OPERATOR"], PERMISSIONS.USERS_WRITE)).toBe(false);
    expect(hasPermission(["VIEWER"], PERMISSIONS.CONTENT_READ)).toBe(true);
    expect(hasPermission(["VIEWER"], PERMISSIONS.CONTENT_WRITE)).toBe(false);
  });

  it("normalizes TikTok handles and validates publishing DTOs", () => {
    const acc = createAccountDtoSchema.parse({
      handle: "aar_demo",
      displayName: "AAR Demo",
    });
    expect(acc.handle).toBe("@aar_demo");

    expect(() =>
      schedulePublishingDtoSchema.parse({
        contentPostId: "not-a-uuid",
        scheduledFor: "invalid-date",
      }),
    ).toThrow();
  });
});
